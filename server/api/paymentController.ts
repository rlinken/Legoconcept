import { Request, Response } from 'express';
import stripe from '../services/stripeService';
import { storage } from '../storage';
import { insertMarketTransactionSchema } from '@shared/schema';

/**
 * Create a payment intent for a direct purchase
 * @param req Request with listing ID and payment method
 * @param res Response object
 */
export async function createPaymentIntent(req: Request, res: Response) {
  try {
    const { listingId, paymentMethodId } = req.body;
    
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    // Get the listing details
    const listing = await storage.getMarketListing(listingId);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    
    // Check if user is trying to buy their own listing
    if (listing.userId === req.user.id) {
      return res.status(400).json({ error: 'Cannot purchase your own listing' });
    }
    
    // Check if listing is still available
    if (listing.status !== 'available') {
      return res.status(400).json({ error: 'Listing is no longer available' });
    }
    
    // Create a payment intent with Stripe
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(listing.price * 100), // Convert to cents for Stripe
      currency: 'usd',
      payment_method: paymentMethodId,
      confirm: true,
      return_url: `${req.protocol}://${req.get('host')}/marketplace/purchase-success`,
      metadata: {
        listingId: listing.id.toString(),
        buyerId: req.user.id.toString(),
        sellerId: listing.userId.toString(),
        setId: listing.setId.toString()
      }
    });
    
    // If payment is successful, update the listing status and create transaction
    if (paymentIntent.status === 'succeeded' || paymentIntent.status === 'processing') {
      // Update listing status
      await storage.updateMarketListing(listing.id, { 
        status: 'sold' 
      });
      
      // Create transaction record
      const transaction = {
        listingId: listing.id,
        buyerId: req.user.id,
        sellerId: listing.userId,
        setId: listing.setId,
        amount: listing.price,
        status: paymentIntent.status === 'succeeded' ? 'completed' : 'processing',
        paymentIntentId: paymentIntent.id,
        transactionDate: new Date().toISOString()
      };
      
      const validatedTransaction = insertMarketTransactionSchema.parse(transaction);
      const newTransaction = await storage.createMarketTransaction(validatedTransaction);
      
      // Return success with transaction details
      return res.status(200).json({
        success: true,
        transaction: newTransaction,
        paymentIntent
      });
    }
    
    // If payment requires additional action
    if (paymentIntent.status === 'requires_action') {
      return res.status(200).json({
        success: false,
        requiresAction: true,
        clientSecret: paymentIntent.client_secret
      });
    }
    
    // Payment failed
    return res.status(400).json({
      success: false,
      error: 'Payment failed'
    });
    
  } catch (error) {
    console.error('Error creating payment intent:', error);
    return res.status(500).json({ 
      error: 'Failed to process payment',
      details: error.message 
    });
  }
}

/**
 * Create a payment intent for a bid/auction purchase
 * @param req Request with auction/bid details
 * @param res Response object
 */
export async function createBidPaymentIntent(req: Request, res: Response) {
  try {
    const { listingId, bidAmount, paymentMethodId } = req.body;
    
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    // Get the listing details
    const listing = await storage.getMarketListing(listingId);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    
    // Check if user is trying to bid on their own listing
    if (listing.userId === req.user.id) {
      return res.status(400).json({ error: 'Cannot bid on your own listing' });
    }
    
    // Check if listing is auction type
    if (listing.listingType !== 'auction') {
      return res.status(400).json({ error: 'This listing is not an auction' });
    }
    
    // Validate bid amount is greater than minimum bid
    if (bidAmount < listing.price) {
      return res.status(400).json({ error: `Bid must be at least ${listing.price}` });
    }
    
    // Create a payment intent with Stripe
    // For auctions, we'll create an uncaptured payment intent that will be captured only if the user wins
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(bidAmount * 100), // Convert to cents for Stripe
      currency: 'usd',
      payment_method: paymentMethodId,
      confirm: true,
      capture_method: 'manual', // Don't capture payment immediately
      return_url: `${req.protocol}://${req.get('host')}/marketplace/bid-success`,
      metadata: {
        listingId: listing.id.toString(),
        bidderId: req.user.id.toString(),
        sellerId: listing.userId.toString(),
        setId: listing.setId.toString(),
        bidAmount: bidAmount.toString()
      }
    });
    
    // If payment intent creation is successful, record the bid
    if (
      paymentIntent.status === 'requires_capture' || 
      paymentIntent.status === 'requires_confirmation' ||
      paymentIntent.status === 'requires_action'
    ) {
      // Record the bid in the database
      // For now, we'll simulate this since we don't have a bids table yet
      const bidRecord = {
        listingId: listing.id,
        userId: req.user.id,
        amount: bidAmount,
        status: 'active',
        timestamp: new Date().toISOString(),
        paymentIntentId: paymentIntent.id
      };
      
      // Update listing with highest bid
      await storage.updateMarketListing(listing.id, { 
        currentHighestBid: bidAmount,
        currentHighestBidderId: req.user.id
      });
      
      // Return success with bid details
      return res.status(200).json({
        success: true,
        bid: bidRecord,
        paymentIntent: {
          id: paymentIntent.id,
          clientSecret: paymentIntent.client_secret,
          status: paymentIntent.status
        }
      });
    }
    
    // If payment requires additional action
    if (paymentIntent.status === 'requires_action') {
      return res.status(200).json({
        success: false,
        requiresAction: true,
        clientSecret: paymentIntent.client_secret
      });
    }
    
    // Payment setup failed
    return res.status(400).json({
      success: false,
      error: 'Payment setup failed'
    });
    
  } catch (error) {
    console.error('Error creating bid payment intent:', error);
    return res.status(500).json({ 
      error: 'Failed to process bid',
      details: error.message 
    });
  }
}

/**
 * Capture a previously created payment intent (e.g., when an auction ends)
 * @param req Request with payment intent ID
 * @param res Response object
 */
export async function capturePaymentIntent(req: Request, res: Response) {
  try {
    const { paymentIntentId } = req.body;
    
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    // Retrieve the payment intent
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    // Check if this user is the seller from the metadata
    const sellerId = Number(paymentIntent.metadata.sellerId);
    if (sellerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to capture this payment' });
    }
    
    // Capture the payment
    const capturedIntent = await stripe.paymentIntents.capture(paymentIntentId);
    
    // Update transaction status
    // For now this is placeholder code until we implement the full auction system
    const listingId = Number(paymentIntent.metadata.listingId);
    await storage.updateMarketListing(listingId, { status: 'sold' });
    
    // Create transaction record
    const transaction = {
      listingId,
      buyerId: Number(paymentIntent.metadata.bidderId),
      sellerId: sellerId,
      setId: Number(paymentIntent.metadata.setId),
      amount: Number(paymentIntent.amount) / 100, // Convert back from cents
      status: 'completed',
      paymentIntentId: capturedIntent.id,
      transactionDate: new Date().toISOString()
    };
    
    const validatedTransaction = insertMarketTransactionSchema.parse(transaction);
    const newTransaction = await storage.createMarketTransaction(validatedTransaction);
    
    return res.status(200).json({
      success: true,
      transaction: newTransaction
    });
    
  } catch (error) {
    console.error('Error capturing payment intent:', error);
    return res.status(500).json({ 
      error: 'Failed to capture payment',
      details: error.message 
    });
  }
}

/**
 * Create a refund for a payment
 * @param req Request with payment intent ID
 * @param res Response object
 */
export async function createRefund(req: Request, res: Response) {
  try {
    const { paymentIntentId, reason } = req.body;
    
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    // Create the refund
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      reason: reason || 'requested_by_customer'
    });
    
    // Update transaction status
    // We would update our transaction record here
    
    return res.status(200).json({
      success: true,
      refund
    });
    
  } catch (error) {
    console.error('Error creating refund:', error);
    return res.status(500).json({ 
      error: 'Failed to process refund',
      details: error.message 
    });
  }
}

/**
 * Webhook handler for Stripe events
 * @param req Request with Stripe event
 * @param res Response object
 */
export async function handleStripeWebhook(req: Request, res: Response) {
  const signature = req.headers['stripe-signature'];
  
  try {
    // Verify webhook signature
    const event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
    
    // Handle different event types
    switch (event.type) {
      case 'payment_intent.succeeded':
        // Handle successful payment
        const paymentIntent = event.data.object;
        // Update transaction status to completed
        break;
        
      case 'payment_intent.payment_failed':
        // Handle failed payment
        // Update transaction status to failed
        break;
        
      case 'charge.refunded':
        // Handle refund
        // Update transaction status to refunded
        break;
        
      default:
        // Unexpected event type
        console.log(`Unhandled event type ${event.type}`);
    }
    
    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).send(`Webhook Error: ${error.message}`);
  }
}