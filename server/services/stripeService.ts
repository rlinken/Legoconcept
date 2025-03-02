import Stripe from 'stripe';
import { MarketListing, MarketTransaction } from '@shared/schema';
import { storage } from '../storage';

// Initialize Stripe with secret key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2023-10-16',
});

/**
 * Create a payment intent for a direct purchase
 * @param listingId The ID of the listing being purchased
 * @param amount The amount to charge in cents
 * @param paymentMethodId The Stripe payment method ID
 * @returns The created payment intent
 */
export async function createPaymentIntent(
  listingId: number,
  amount: number,
  paymentMethodId: string
) {
  // Get the listing details
  const listing = await storage.getMarketListing(listingId);
  
  if (!listing) {
    throw new Error('Listing not found');
  }
  
  // Create a payment intent with the payment method
  const paymentIntent = await stripe.paymentIntents.create({
    amount,
    currency: 'usd',
    payment_method: paymentMethodId,
    confirm: true,
    metadata: {
      listingId: listingId.toString(),
      setId: listing.setId.toString(),
      sellerId: listing.userId.toString(),
    },
  });
  
  return paymentIntent;
}

/**
 * Create a refund for a payment
 * @param paymentIntentId The payment intent ID to refund
 * @param amount The amount to refund in cents (optional, defaults to full amount)
 * @returns The created refund
 */
export async function createRefund(paymentIntentId: string, amount?: number) {
  return await stripe.refunds.create({
    payment_intent: paymentIntentId,
    amount,
  });
}

/**
 * Retrieve a payment intent by ID
 * @param paymentIntentId The payment intent ID
 * @returns The payment intent
 */
export async function getPaymentIntent(paymentIntentId: string) {
  return await stripe.paymentIntents.retrieve(paymentIntentId);
}

/**
 * Calculate platform fee based on transaction amount
 * @param amount The transaction amount (in USD cents)
 * @returns The platform fee amount (in USD cents)
 */
export function calculatePlatformFee(amount: number): number {
  // 5% platform fee
  return Math.round(amount * 0.05);
}

/**
 * Create a market transaction from a payment intent
 * @param paymentIntent The Stripe payment intent
 * @returns The created transaction
 */
export async function createTransactionFromPaymentIntent(
  paymentIntent: Stripe.PaymentIntent
): Promise<MarketTransaction> {
  const { metadata, amount } = paymentIntent;
  
  if (!metadata?.listingId || !metadata?.sellerId) {
    throw new Error('Missing required metadata in payment intent');
  }
  
  const listingId = parseInt(metadata.listingId);
  const sellerId = parseInt(metadata.sellerId);
  
  // Parse buyer ID from client reference ID if available
  const buyerId = paymentIntent.description?.startsWith('Buyer:') 
    ? parseInt(paymentIntent.description.split(':')[1])
    : 0;
  
  if (!buyerId) {
    throw new Error('Missing buyer ID in payment intent');
  }
  
  // Create the transaction record
  const transaction = await storage.createMarketTransaction({
    listingId,
    buyerId,
    sellerId,
    price: amount / 100, // Convert cents to dollars
    paymentIntentId: paymentIntent.id,
    status: paymentIntent.status === 'succeeded' ? 'completed' : 'pending',
    platformFee: calculatePlatformFee(amount) / 100, // Convert cents to dollars
    transactionDate: new Date().toISOString(),
  });
  
  // Update the listing to mark it as sold
  if (paymentIntent.status === 'succeeded') {
    await storage.updateMarketListing(listingId, {
      status: 'sold',
      soldDate: new Date().toISOString(),
    });
  }
  
  return transaction;
}

/**
 * Handle a webhook event from Stripe
 * @param event The Stripe event
 */
export async function handleWebhookEvent(event: Stripe.Event) {
  switch (event.type) {
    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      await handlePaymentIntentSucceeded(paymentIntent);
      break;
    case 'payment_intent.payment_failed':
      const failedPaymentIntent = event.data.object as Stripe.PaymentIntent;
      await handlePaymentIntentFailed(failedPaymentIntent);
      break;
    case 'charge.refunded':
      const charge = event.data.object as Stripe.Charge;
      await handleChargeRefunded(charge);
      break;
  }
}

/**
 * Handle a successful payment intent
 * @param paymentIntent The successful payment intent
 */
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  // Create a transaction record if it doesn't exist
  const existingTransactions = await storage.getTransactionsByPaymentIntentId(paymentIntent.id);
  
  if (existingTransactions.length === 0) {
    await createTransactionFromPaymentIntent(paymentIntent);
  } else {
    // Update existing transaction to completed
    const transaction = existingTransactions[0];
    await storage.updateTransaction(transaction.id, {
      status: 'completed',
    });
    
    // Update the listing to mark it as sold
    await storage.updateMarketListing(transaction.listingId, {
      status: 'sold',
      soldDate: new Date().toISOString(),
    });
  }
  
  // Create a notification for the seller
  if (paymentIntent.metadata?.sellerId) {
    const sellerId = parseInt(paymentIntent.metadata.sellerId);
    const listing = paymentIntent.metadata.listingId 
      ? await storage.getMarketListing(parseInt(paymentIntent.metadata.listingId))
      : null;
    
    if (listing) {
      const set = await storage.getLegoSet(listing.setId);
      if (set) {
        await storage.createNotification({
          userId: sellerId,
          type: 'transaction',
          title: 'Item Sold!',
          message: `Your listing for ${set.name} has been sold for $${(paymentIntent.amount / 100).toFixed(2)}`,
          read: false,
          createdAt: new Date().toISOString(),
          linkUrl: '/transactions',
        });
      }
    }
  }
}

/**
 * Handle a failed payment intent
 * @param paymentIntent The failed payment intent
 */
async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
  // Update any existing transactions to failed
  const existingTransactions = await storage.getTransactionsByPaymentIntentId(paymentIntent.id);
  
  if (existingTransactions.length > 0) {
    const transaction = existingTransactions[0];
    await storage.updateTransaction(transaction.id, {
      status: 'failed',
    });
  }
}

/**
 * Handle a refunded charge
 * @param charge The refunded charge
 */
async function handleChargeRefunded(charge: Stripe.Charge) {
  if (!charge.payment_intent) return;
  
  const paymentIntentId = typeof charge.payment_intent === 'string' 
    ? charge.payment_intent 
    : charge.payment_intent.id;
  
  // Update any existing transactions to refunded
  const existingTransactions = await storage.getTransactionsByPaymentIntentId(paymentIntentId);
  
  if (existingTransactions.length > 0) {
    const transaction = existingTransactions[0];
    await storage.updateTransaction(transaction.id, {
      status: 'refunded',
    });
    
    // Create a notification for the buyer
    await storage.createNotification({
      userId: transaction.buyerId,
      type: 'transaction',
      title: 'Refund Processed',
      message: `Your purchase has been refunded: $${(charge.amount_refunded / 100).toFixed(2)}`,
      read: false,
      createdAt: new Date().toISOString(),
      linkUrl: '/transactions',
    });
  }
}