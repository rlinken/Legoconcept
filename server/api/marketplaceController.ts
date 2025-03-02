import { Request, Response } from 'express';
import { storage } from '../storage';
import { insertMarketTransactionSchema } from '@shared/schema';
import {
  createConnectedAccount,
  createAccountOnboardingLink,
  createMarketplacePayment,
  calculatePlatformFee,
  checkAccountStatus
} from '../services/stripeConnectService';

/**
 * Create or get a Stripe Connect account for a seller
 * @param req Request with user details
 * @param res Response object
 */
export async function getOrCreateSellerAccount(req: Request, res: Response) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'User not authenticated' });
  }

  try {
    const userId = req.user.id;
    
    // Check if user already has a Stripe account ID stored
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // If user already has a connected account, check its status
    if (user.stripeAccountId) {
      const accountStatus = await checkAccountStatus(user.stripeAccountId);
      return res.json({
        accountId: user.stripeAccountId,
        status: accountStatus,
        isComplete: accountStatus.charges_enabled && accountStatus.payouts_enabled
      });
    }
    
    // User doesn't have a connected account, create one
    const account = await createConnectedAccount(
      userId,
      user.email || req.body.email,
      req.body.country || 'US'
    );
    
    // Update user with stripe account ID
    await storage.updateUser(userId, { stripeAccountId: account.id });
    
    // Return new account info
    res.status(201).json({
      accountId: account.id,
      status: {
        charges_enabled: account.charges_enabled,
        payouts_enabled: account.payouts_enabled,
        requirements: account.requirements
      },
      isComplete: false
    });
    
  } catch (error) {
    console.error('Error in seller account setup:', error);
    res.status(500).json({ 
      error: 'Failed to set up seller account',
      details: error.message
    });
  }
}

/**
 * Generate a Stripe Connect onboarding link for a seller
 * @param req Request with account ID
 * @param res Response object
 */
export async function createSellerOnboardingLink(req: Request, res: Response) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  
  try {
    const userId = req.user.id;
    
    // Get user's stripe account ID
    const user = await storage.getUser(userId);
    if (!user || !user.stripeAccountId) {
      return res.status(400).json({ error: 'User does not have a Stripe account set up yet' });
    }
    
    // Create refresh and return URLs
    const host = `${req.protocol}://${req.get('host')}`;
    const refreshUrl = `${host}/profile?tab=seller&refresh=true`;
    const returnUrl = `${host}/profile?tab=seller&success=true`;
    
    // Generate onboarding link
    const onboardingLink = await createAccountOnboardingLink(
      user.stripeAccountId,
      refreshUrl,
      returnUrl
    );
    
    res.json({ url: onboardingLink });
    
  } catch (error) {
    console.error('Error creating onboarding link:', error);
    res.status(500).json({ 
      error: 'Failed to create onboarding link',
      details: error.message
    });
  }
}

/**
 * Process a marketplace purchase
 * @param req Request with listing, buyer, and payment details
 * @param res Response object
 */
export async function processPurchase(req: Request, res: Response) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  
  try {
    const { listingId, paymentMethodId } = req.body;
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
    
    // Get seller info to get their Stripe account ID
    const seller = await storage.getUser(listing.userId);
    if (!seller || !seller.stripeAccountId) {
      return res.status(400).json({ error: 'Seller does not have payment processing set up' });
    }
    
    // Get set details
    const set = await storage.getLegoSet(listing.setId);
    if (!set) {
      return res.status(404).json({ error: 'Set information not found' });
    }
    
    // Convert price to cents for Stripe
    const amountInCents = Math.round(listing.price * 100);
    
    // Calculate platform fee
    const platformFee = calculatePlatformFee(amountInCents);
    
    // Create payment intent with transfer to seller
    const paymentIntent = await createMarketplacePayment(
      amountInCents,
      platformFee,
      seller.stripeAccountId,
      {
        buyerId: buyerId.toString(),
        sellerId: seller.id.toString(),
        listingId: listing.id.toString(),
        setId: set.id.toString(),
        setName: set.name,
        setNumber: set.setNumber
      }
    );
    
    // Create a transaction record
    const transaction = {
      listingId: listing.id,
      buyerId: buyerId,
      sellerId: seller.id,
      setId: set.id,
      amount: listing.price,
      platformFee: platformFee / 100, // Store fee in dollars
      status: 'pending',
      paymentIntentId: paymentIntent.id,
      transactionDate: new Date().toISOString()
    };
    
    const validatedTransaction = insertMarketTransactionSchema.parse(transaction);
    const newTransaction = await storage.createMarketTransaction(validatedTransaction);
    
    // Update the listing status
    await storage.updateMarketListing(listing.id, {
      status: 'pending'
    });
    
    // Return payment intent client secret for frontend to complete payment
    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      transaction: newTransaction
    });
    
  } catch (error) {
    console.error('Error processing purchase:', error);
    res.status(500).json({ 
      error: 'Failed to process purchase',
      details: error.message
    });
  }
}

/**
 * Handle webhook events from Stripe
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
    const event = require('stripe')(process.env.STRIPE_SECRET_KEY).webhooks.constructEvent(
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
        
      case 'account.updated':
        await handleAccountUpdate(event.data.object);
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
  // Extract metadata
  const { listingId } = paymentIntent.metadata;
  
  if (!listingId) {
    console.error('Missing listing ID in payment intent metadata');
    return;
  }
  
  try {
    // Find the transaction
    const transactions = await storage.getTransactionsByPaymentIntentId(paymentIntent.id);
    if (transactions.length === 0) {
      console.error(`No transaction found for payment intent ${paymentIntent.id}`);
      return;
    }
    
    const transaction = transactions[0];
    
    // Update transaction status
    await storage.updateTransaction(transaction.id, {
      status: 'completed'
    });
    
    // Update the listing status
    await storage.updateMarketListing(parseInt(listingId), {
      status: 'sold'
    });
    
    // Create notification for buyer
    await storage.createNotification({
      userId: transaction.buyerId,
      title: 'Purchase Complete!',
      message: `Your purchase of ${paymentIntent.metadata.setName || 'LEGO set'} is complete.`,
      type: 'transaction',
      read: false,
      createdAt: new Date().toISOString()
    });
    
    // Create notification for seller
    await storage.createNotification({
      userId: transaction.sellerId,
      title: 'Item Sold!',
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
  const { listingId } = paymentIntent.metadata;
  
  if (!listingId) {
    console.error('Missing listing ID in payment intent metadata');
    return;
  }
  
  try {
    // Find the transaction
    const transactions = await storage.getTransactionsByPaymentIntentId(paymentIntent.id);
    if (transactions.length === 0) {
      console.error(`No transaction found for payment intent ${paymentIntent.id}`);
      return;
    }
    
    const transaction = transactions[0];
    
    // Update transaction status
    await storage.updateTransaction(transaction.id, {
      status: 'failed'
    });
    
    // Revert listing to available
    await storage.updateMarketListing(parseInt(listingId), {
      status: 'available'
    });
    
    // Create notification for buyer
    await storage.createNotification({
      userId: transaction.buyerId,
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
 * Handle Stripe Connect account updates
 * @param account The account object from Stripe
 */
async function handleAccountUpdate(account: any) {
  // Find user with this Stripe account ID
  try {
    const users = await storage.getUsersByStripeAccountId(account.id);
    if (users.length === 0) {
      console.log(`No user found with Stripe account ID ${account.id}`);
      return;
    }
    
    const user = users[0];
    
    // If account becomes fully-enabled, notify the user
    if (account.charges_enabled && account.payouts_enabled) {
      await storage.createNotification({
        userId: user.id,
        title: 'Seller Account Ready',
        message: 'Your seller account is now fully set up! You can start listing items for sale.',
        type: 'account',
        read: false,
        createdAt: new Date().toISOString()
      });
      
      // Update user record with seller status
      await storage.updateUser(user.id, {
        isSeller: true
      });
    }
    
  } catch (error) {
    console.error('Error handling account update:', error);
  }
}

/**
 * Get a user's Stripe Connect account status
 * @param req Request with user ID
 * @param res Response object
 */
export async function getSellerAccountStatus(req: Request, res: Response) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  
  try {
    const userId = req.params.userId ? parseInt(req.params.userId) : req.user.id;
    
    // If checking someone else's status, only allow if it's your own or you're admin
    if (userId !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ error: 'Not authorized to view this information' });
    }
    
    // Get user info
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // If no Stripe account, return not setup
    if (!user.stripeAccountId) {
      return res.json({
        status: 'not_setup',
        isComplete: false
      });
    }
    
    // Get account status from Stripe
    const accountStatus = await checkAccountStatus(user.stripeAccountId);
    
    res.json({
      status: accountStatus,
      isComplete: accountStatus.charges_enabled && accountStatus.payouts_enabled
    });
    
  } catch (error) {
    console.error('Error getting seller account status:', error);
    res.status(500).json({ 
      error: 'Failed to get seller account status',
      details: error.message
    });
  }
}