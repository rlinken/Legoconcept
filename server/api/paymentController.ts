import { Request, Response } from "express";
import { storage } from "../storage";
import Stripe from "stripe";
import { z } from "zod";
import {
  createPaymentIntent as stripeCreatePaymentIntent,
  createRefund as stripeCreateRefund,
  getPaymentIntent as stripeGetPaymentIntent,
  handleWebhookEvent,
} from "../services/stripeService";

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16' as any, // Type assertion as a workaround for version mismatch
});

// Schema for validating payment intent requests
const paymentIntentSchema = z.object({
  listingId: z.number(),
  paymentMethodId: z.string(),
  amount: z.number().int().positive(),
  buyerId: z.number().optional(),
});

/**
 * Create a payment intent for a direct purchase
 * @param req Request with listing ID and payment method
 * @param res Response object
 */
export async function createPaymentIntent(req: Request, res: Response) {
  try {
    const { listingId, paymentMethodId, amount, buyerId } = paymentIntentSchema.parse(req.body);
    
    // Get the current user ID if it's not provided in the request
    const userId = buyerId || (req.user?.id || 0);
    
    if (userId === 0) {
      return res.status(401).json({ error: "User not authenticated" });
    }
    
    // Set the description to include the buyer ID
    const description = `Buyer:${userId}`;
    
    // Create a payment intent
    const paymentIntent = await stripeCreatePaymentIntent(
      listingId,
      amount,
      paymentMethodId
    );
    
    // Create a transaction record
    await storage.createMarketTransaction({
      listingId,
      buyerId: userId,
      sellerId: (await storage.getMarketListing(listingId))?.userId || 0,
      price: amount / 100, // Convert from cents to dollars
      paymentIntentId: paymentIntent.id,
      status: paymentIntent.status === 'succeeded' ? 'completed' : 'pending',
      platformFee: (amount * 0.05) / 100, // 5% platform fee, converted to dollars
      transactionDate: new Date().toISOString(),
    });
    
    return res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      status: paymentIntent.status,
    });
  } catch (error) {
    console.error('Payment intent creation error:', error);
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
}

/**
 * Create a refund for a payment
 * @param req Request with payment intent ID
 * @param res Response object
 */
export async function createRefund(req: Request, res: Response) {
  try {
    const { paymentIntentId, amount } = req.body;
    
    if (!paymentIntentId) {
      return res.status(400).json({ error: "Payment intent ID is required" });
    }
    
    // Create the refund
    const refund = await stripeCreateRefund(paymentIntentId, amount);
    
    // Get the transaction by payment intent ID
    const transactions = await storage.getTransactionsByPaymentIntentId(paymentIntentId);
    
    if (transactions.length > 0) {
      // Update the transaction status to refunded
      await storage.updateTransaction(transactions[0].id, {
        status: 'refunded',
      });
      
      // Create a notification for the buyer
      await storage.createNotification({
        userId: transactions[0].buyerId,
        type: 'transaction',
        title: 'Refund Processed',
        message: `Your purchase has been refunded: $${((amount || refund.amount) / 100).toFixed(2)}`,
        read: false,
        createdAt: new Date().toISOString(),
        linkUrl: '/transactions',
      });
    }
    
    return res.status(200).json(refund);
  } catch (error) {
    console.error('Refund creation error:', error);
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
}

/**
 * Get payment intent status
 * @param req Request with payment intent ID
 * @param res Response object
 */
export async function getPaymentIntentStatus(req: Request, res: Response) {
  try {
    const { paymentIntentId } = req.params;
    
    if (!paymentIntentId) {
      return res.status(400).json({ error: "Payment intent ID is required" });
    }
    
    const paymentIntent = await stripeGetPaymentIntent(paymentIntentId);
    
    return res.status(200).json({
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error('Payment intent retrieval error:', error);
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
}

/**
 * Create a payment intent for a bid/auction
 * @param req Request with listing ID and bid amount
 * @param res Response object
 */
export async function createBidPaymentIntent(req: Request, res: Response) {
  try {
    const { listingId, amount, buyerId } = req.body;
    
    if (!listingId || !amount) {
      return res.status(400).json({ error: "Listing ID and amount are required" });
    }
    
    // Get the current user ID if it's not provided in the request
    const userId = buyerId || (req.user?.id || 0);
    
    if (userId === 0) {
      return res.status(401).json({ error: "User not authenticated" });
    }
    
    // Create a payment intent without immediate confirmation for bids
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      setup_future_usage: 'off_session',
      metadata: {
        listingId: listingId.toString(),
        buyerId: userId.toString(),
        type: 'bid'
      },
    });
    
    return res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      status: paymentIntent.status,
    });
  } catch (error) {
    console.error('Bid payment intent creation error:', error);
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
}

/**
 * Capture a previously created payment intent
 * @param req Request with payment intent ID
 * @param res Response object
 */
export async function capturePaymentIntent(req: Request, res: Response) {
  try {
    const { paymentIntentId, paymentMethodId } = req.body;
    
    if (!paymentIntentId || !paymentMethodId) {
      return res.status(400).json({ error: "Payment intent ID and payment method ID are required" });
    }
    
    // Confirm the payment intent with the payment method
    const paymentIntent = await stripe.paymentIntents.confirm(paymentIntentId, {
      payment_method: paymentMethodId,
    });
    
    // Get the transaction by payment intent ID
    const transactions = await storage.getTransactionsByPaymentIntentId(paymentIntentId);
    
    if (transactions.length > 0) {
      // Update the transaction status
      await storage.updateTransaction(transactions[0].id, {
        status: paymentIntent.status === 'succeeded' ? 'completed' : 'pending',
      });
    } else {
      // If no transaction exists yet (for bids that are being captured),
      // Create a new transaction record using the metadata from the payment intent
      const listingId = Number(paymentIntent.metadata.listingId);
      const listing = await storage.getMarketListing(listingId);
      
      if (listing) {
        await storage.createMarketTransaction({
          listingId,
          buyerId: Number(paymentIntent.metadata.buyerId) || 0,
          sellerId: listing.userId,
          price: paymentIntent.amount / 100, // Convert from cents to dollars
          paymentIntentId: paymentIntent.id,
          status: paymentIntent.status === 'succeeded' ? 'completed' : 'pending',
          platformFee: (paymentIntent.amount * 0.05) / 100, // 5% platform fee, converted to dollars
        });
      }
    }
    
    return res.status(200).json({
      status: paymentIntent.status,
      paymentIntentId: paymentIntent.id,
    });
  } catch (error) {
    console.error('Payment intent capture error:', error);
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
}

export async function handleStripeWebhook(req: Request, res: Response) {
  const signature = req.headers['stripe-signature'];
  
  if (!signature || typeof signature !== 'string') {
    return res.status(400).json({ error: "Missing stripe-signature header" });
  }
  
  try {
    // Since this is a demo, we'll just accept the event as is
    // In production, you'd validate the webhook signature
    const event = req.body;
    
    // Handle the event based on its type
    await handleWebhookEvent(event);
    
    // Return a 200 response to acknowledge receipt of the event
    return res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
}