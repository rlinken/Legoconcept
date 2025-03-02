import { Request, Response } from 'express';
import Stripe from 'stripe';
import { storage } from '../storage';
import { calculatePlatformFee } from '../services/stripeConnectService';

// Initialize Stripe with the secret key
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

if (!stripeSecretKey) {
  console.error('Missing Stripe secret key. Set STRIPE_SECRET_KEY in environment variables.');
  process.exit(1);
}

const stripe = new Stripe(stripeSecretKey, {
  apiVersion: '2023-10-16', // Use the latest API version
});

/**
 * Create a payment intent for a direct purchase
 * @param req Request with listing ID and payment method
 * @param res Response object
 */
export async function createPaymentIntent(req: Request, res: Response) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  
  try {
    const { listingId } = req.body;
    const buyerId = req.user.id;
    
    // Get the listing
    const listing = await storage.getMarketListing(listingId);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    
    // Check if listing is available
    if (listing.status !== 'available') {
      return res.status(400).json({ error: 'Listing is no longer available' });
    }
    
    // Make sure buyer is not the seller
    if (listing.userId === buyerId) {
      return res.status(400).json({ error: 'Cannot purchase your own listing' });
    }
    
    // Get seller info
    const seller = await storage.getUser(listing.userId);
    if (!seller) {
      return res.status(404).json({ error: 'Seller information not found' });
    }
    
    // Get set details
    const set = await storage.getLegoSet(listing.setId);
    if (!set) {
      return res.status(404).json({ error: 'Set information not found' });
    }
    
    // Convert price to cents for Stripe
    const amountInCents = Math.round(listing.price * 100);
    
    // Create a payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: 'usd',
      metadata: {
        buyerId: buyerId.toString(),
        sellerId: seller.id.toString(),
        listingId: listing.id.toString(),
        setId: set.id.toString(),
        setName: set.name,
        setNumber: set.setNumber
      }
    });
    
    // Response with client secret
    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id
    });
    
  } catch (error) {
    console.error('Error creating payment intent:', error);
    res.status(500).json({ 
      error: 'Failed to create payment intent',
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
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  
  try {
    const { listingId, bidAmount } = req.body;
    const buyerId = req.user.id;
    
    // Get the listing
    const listing = await storage.getMarketListing(listingId);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    
    // Check if listing is an auction
    if (listing.type !== 'auction') {
      return res.status(400).json({ error: 'Listing is not an auction' });
    }
    
    // Check if the auction is still active
    if (listing.status !== 'available' || new Date(listing.endDate) < new Date()) {
      return res.status(400).json({ error: 'Auction has ended' });
    }
    
    // Make sure buyer is not the seller
    if (listing.userId === buyerId) {
      return res.status(400).json({ error: 'Cannot bid on your own listing' });
    }
    
    // Get set details
    const set = await storage.getLegoSet(listing.setId);
    if (!set) {
      return res.status(404).json({ error: 'Set information not found' });
    }
    
    // Convert price to cents for Stripe
    const amountInCents = Math.round(bidAmount * 100);
    
    // Create a payment intent but set up as manual confirmation
    // since we'll only capture this payment if the bid wins
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: 'usd',
      setup_future_usage: 'off_session', // Allow capturing later
      capture_method: 'manual', // Don't capture funds immediately
      metadata: {
        buyerId: buyerId.toString(),
        sellerId: listing.userId.toString(),
        listingId: listing.id.toString(),
        setId: set.id.toString(),
        setName: set.name,
        setNumber: set.setNumber,
        bidAmount: bidAmount.toString(),
        isAuction: 'true'
      }
    });
    
    // Response with client secret
    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id
    });
    
  } catch (error) {
    console.error('Error creating bid payment intent:', error);
    res.status(500).json({ 
      error: 'Failed to create bid payment intent',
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
  if (!req.isAuthenticated() || !req.user.isAdmin) {
    return res.status(401).json({ error: 'Not authorized' });
  }
  
  try {
    const { paymentIntentId } = req.body;
    
    // Get the payment intent
    const paymentIntent = await stripe.paymentIntents.capture(paymentIntentId);
    
    // Extract metadata
    const { listingId, buyerId, sellerId, setId } = paymentIntent.metadata;
    
    if (!listingId || !buyerId || !sellerId || !setId) {
      return res.status(400).json({ error: 'Missing required metadata in payment intent' });
    }
    
    // Update the listing status
    await storage.updateMarketListing(parseInt(listingId), {
      status: 'sold'
    });
    
    // Calculate platform fee
    const platformFee = calculatePlatformFee(paymentIntent.amount);
    
    // Create a transaction record
    const transaction = {
      listingId: parseInt(listingId),
      buyerId: parseInt(buyerId),
      sellerId: parseInt(sellerId),
      setId: parseInt(setId),
      amount: paymentIntent.amount / 100, // Convert cents to dollars
      platformFee: platformFee / 100, // Convert cents to dollars
      status: 'completed',
      paymentIntentId: paymentIntent.id,
      transactionDate: new Date().toISOString()
    };
    
    const newTransaction = await storage.createMarketTransaction(transaction);
    
    // Create notifications
    // For buyer
    await storage.createNotification({
      userId: parseInt(buyerId),
      title: 'Auction Won!',
      message: `You've won the auction for ${paymentIntent.metadata.setName || 'LEGO set'}!`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
    // For seller
    await storage.createNotification({
      userId: parseInt(sellerId),
      title: 'Auction Completed',
      message: `Your auction for ${paymentIntent.metadata.setName || 'LEGO set'} has ended and sold.`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
    res.json({
      success: true,
      transaction: newTransaction
    });
    
  } catch (error) {
    console.error('Error capturing payment intent:', error);
    res.status(500).json({ 
      error: 'Failed to capture payment intent',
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
  if (!req.isAuthenticated() || !req.user.isAdmin) {
    return res.status(401).json({ error: 'Not authorized' });
  }
  
  try {
    const { paymentIntentId, reason } = req.body;
    
    // Create the refund
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      reason: reason || 'requested_by_customer'
    });
    
    // Get the payment intent to access metadata
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    // Extract metadata
    const { listingId, buyerId, sellerId } = paymentIntent.metadata;
    
    if (!listingId || !buyerId || !sellerId) {
      return res.status(400).json({ error: 'Missing required metadata in payment intent' });
    }
    
    // Update transaction status
    const transactions = await storage.getTransactionsByPaymentIntentId(paymentIntentId);
    if (transactions.length > 0) {
      await storage.updateTransaction(transactions[0].id, {
        status: 'refunded'
      });
    }
    
    // If listing was sold, make it available again
    await storage.updateMarketListing(parseInt(listingId), {
      status: 'available'
    });
    
    // Create notifications
    // For buyer
    await storage.createNotification({
      userId: parseInt(buyerId),
      title: 'Purchase Refunded',
      message: `Your purchase has been refunded. Reason: ${reason || 'Customer request'}`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
    // For seller
    await storage.createNotification({
      userId: parseInt(sellerId),
      title: 'Sale Refunded',
      message: `A sale has been refunded. Reason: ${reason || 'Customer request'}`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
    res.json({
      success: true,
      refund: refund
    });
    
  } catch (error) {
    console.error('Error creating refund:', error);
    res.status(500).json({ 
      error: 'Failed to create refund',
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
  const signature = req.headers['stripe-signature'] as string;
  
  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(400).json({ error: 'Missing stripe signature or webhook secret' });
  }
  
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
        await handlePaymentSuccess(event.data.object);
        break;
        
      case 'payment_intent.payment_failed':
        await handlePaymentFailure(event.data.object);
        break;
        
      case 'charge.refunded':
        await handleRefund(event.data.object);
        break;
        
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
    
    res.json({ received: true });
    
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({ error: 'Webhook error', details: error.message });
  }
}

/**
 * Handle successful payment completion
 * @param paymentIntent The payment intent object from Stripe
 */
async function handlePaymentSuccess(paymentIntent: any) {
  // Only process if this is not an auction (those are handled separately)
  if (paymentIntent.metadata.isAuction === 'true') {
    return;
  }
  
  // Extract metadata
  const { listingId, buyerId, sellerId, setId } = paymentIntent.metadata;
  
  if (!listingId || !buyerId || !sellerId || !setId) {
    console.error('Missing required metadata in payment intent');
    return;
  }
  
  try {
    // Update the listing status
    await storage.updateMarketListing(parseInt(listingId), {
      status: 'sold'
    });
    
    // Calculate platform fee
    const platformFee = calculatePlatformFee(paymentIntent.amount);
    
    // Create a transaction record
    const transaction = {
      listingId: parseInt(listingId),
      buyerId: parseInt(buyerId),
      sellerId: parseInt(sellerId),
      setId: parseInt(setId),
      amount: paymentIntent.amount / 100, // Convert cents to dollars
      platformFee: platformFee / 100, // Convert cents to dollars
      status: 'completed',
      paymentIntentId: paymentIntent.id,
      transactionDate: new Date().toISOString()
    };
    
    await storage.createMarketTransaction(transaction);
    
    // Create notifications
    // For buyer
    await storage.createNotification({
      userId: parseInt(buyerId),
      title: 'Purchase Complete',
      message: `Your purchase of ${paymentIntent.metadata.setName || 'LEGO set'} is complete.`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
    // For seller
    await storage.createNotification({
      userId: parseInt(sellerId),
      title: 'Item Sold',
      message: `Your listing for ${paymentIntent.metadata.setName || 'LEGO set'} has been sold.`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Error handling payment success:', error);
  }
}

/**
 * Handle payment failure
 * @param paymentIntent The payment intent object from Stripe
 */
async function handlePaymentFailure(paymentIntent: any) {
  // Extract metadata
  const { listingId, buyerId } = paymentIntent.metadata;
  
  if (!listingId || !buyerId) {
    console.error('Missing required metadata in payment intent');
    return;
  }
  
  try {
    // Create notification for buyer
    await storage.createNotification({
      userId: parseInt(buyerId),
      title: 'Payment Failed',
      message: `Your payment for ${paymentIntent.metadata.setName || 'LEGO set'} could not be processed.`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Error handling payment failure:', error);
  }
}

/**
 * Handle refunded charge
 * @param charge The charge object from Stripe
 */
async function handleRefund(charge: any) {
  // Get the payment intent ID
  const paymentIntentId = charge.payment_intent;
  
  if (!paymentIntentId) {
    console.error('Missing payment intent ID in charge object');
    return;
  }
  
  try {
    // Get the payment intent to access metadata
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    // Extract metadata
    const { listingId, buyerId, sellerId } = paymentIntent.metadata;
    
    if (!listingId || !buyerId || !sellerId) {
      console.error('Missing required metadata in payment intent');
      return;
    }
    
    // Update transaction status
    const transactions = await storage.getTransactionsByPaymentIntentId(paymentIntentId);
    if (transactions.length > 0) {
      await storage.updateTransaction(transactions[0].id, {
        status: 'refunded'
      });
    }
    
    // If listing was sold, make it available again
    await storage.updateMarketListing(parseInt(listingId), {
      status: 'available'
    });
    
    // Create notifications
    // For buyer
    await storage.createNotification({
      userId: parseInt(buyerId),
      title: 'Purchase Refunded',
      message: `Your purchase has been refunded.`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
    // For seller
    await storage.createNotification({
      userId: parseInt(sellerId),
      title: 'Sale Refunded',
      message: `A sale has been refunded.`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Error handling refund:', error);
  }
}