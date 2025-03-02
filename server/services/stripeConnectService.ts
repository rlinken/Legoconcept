import Stripe from 'stripe';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Stripe with the secret key
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

if (!stripeSecretKey) {
  console.error('Missing Stripe secret key. Set STRIPE_SECRET_KEY in environment variables.');
  process.exit(1);
}

const stripe = new Stripe(stripeSecretKey, {
  apiVersion: '2023-10-16', // Match the installed stripe version
});

/**
 * Create a new Stripe Connect account for a seller
 * @param userId User ID in our system
 * @param email User's email address
 * @param country User's country (2-letter code)
 * @returns The created Stripe account object
 */
export async function createConnectedAccount(userId: number, email: string, country: string = 'US') {
  try {
    // For Express or Custom accounts, we would typically redirect them to Stripe's onboarding
    // For Standard accounts (simplest), we can create directly
    const account = await stripe.accounts.create({
      type: 'express', // 'express' offers a balance between simplicity and customization
      country,
      email,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: 'individual',
      metadata: {
        userId: userId.toString(),
      },
    });
    
    return account;
  } catch (error) {
    console.error('Error creating Stripe connected account:', error);
    throw error;
  }
}

/**
 * Generate a link for the user to complete their Stripe Connect onboarding
 * @param accountId Stripe account ID
 * @param refreshUrl URL to redirect to if onboarding is incomplete
 * @param returnUrl URL to redirect to after onboarding is complete
 * @returns The onboarding link
 */
export async function createAccountOnboardingLink(accountId: string, refreshUrl: string, returnUrl: string) {
  try {
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: refreshUrl,
      return_url: returnUrl,
      type: 'account_onboarding',
    });
    
    return accountLink.url;
  } catch (error) {
    console.error('Error creating account onboarding link:', error);
    throw error;
  }
}

/**
 * Create a payment intent for a marketplace transaction
 * @param amount Amount to charge (in USD cents)
 * @param fee Your platform's fee (in USD cents)
 * @param sellerAccountId The seller's Stripe account ID
 * @param metadata Additional metadata for the transaction
 * @returns The created payment intent
 */
export async function createMarketplacePayment(
  amount: number,
  fee: number,
  sellerAccountId: string,
  metadata: Record<string, string> = {}
) {
  try {
    // Ensure the amount is greater than the fee
    if (amount <= fee) {
      throw new Error('Amount must be greater than fee');
    }
    
    // Amount to transfer to the seller after taking platform fee
    const transferAmount = amount - fee;
    
    // Create a payment intent with an automatic transfer to the seller
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      transfer_data: {
        amount: transferAmount,
        destination: sellerAccountId,
      },
      metadata: {
        ...metadata,
        fee: fee.toString(),
        seller_account: sellerAccountId,
        platform_fee: fee.toString(),
        seller_amount: transferAmount.toString(),
      },
      application_fee_amount: fee,
    });
    
    return paymentIntent;
  } catch (error) {
    console.error('Error creating marketplace payment:', error);
    throw error;
  }
}

/**
 * Retrieve an account's balance
 * @param accountId The account ID
 * @returns The account balance
 */
export async function getAccountBalance(accountId: string) {
  try {
    const balance = await stripe.balance.retrieve({
      stripeAccount: accountId,
    });
    
    return balance;
  } catch (error) {
    console.error('Error retrieving account balance:', error);
    throw error;
  }
}

/**
 * Calculate platform fee based on transaction amount
 * @param amount The transaction amount (in USD cents)
 * @returns The platform fee amount (in USD cents)
 */
export function calculatePlatformFee(amount: number): number {
  // Example fee structure: 10% platform fee
  // You can customize this based on your business model
  const platformFeePercentage = 0.10; // 10%
  
  // Calculate fee
  const fee = Math.round(amount * platformFeePercentage);
  
  // Ensure minimum fee of 50 cents
  return Math.max(fee, 50);
}

/**
 * Create a payout for a seller
 * @param accountId The seller's Stripe account ID
 * @param amount The amount to pay out (in USD cents)
 * @returns The created payout
 */
export async function createPayout(accountId: string, amount: number) {
  try {
    const payout = await stripe.payouts.create(
      {
        amount,
        currency: 'usd',
      },
      {
        stripeAccount: accountId,
      }
    );
    
    return payout;
  } catch (error) {
    console.error('Error creating payout:', error);
    throw error;
  }
}

/**
 * Check the status of a connected account
 * @param accountId The Stripe account ID to check
 * @returns The account details with onboarding status
 */
export async function checkAccountStatus(accountId: string) {
  try {
    const account = await stripe.accounts.retrieve(accountId);
    
    return {
      id: account.id,
      charges_enabled: account.charges_enabled,
      payouts_enabled: account.payouts_enabled,
      requirements: account.requirements,
      capabilities: account.capabilities,
    };
  } catch (error) {
    console.error('Error checking account status:', error);
    throw error;
  }
}

export default stripe;