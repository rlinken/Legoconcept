/**
 * Seller Verification Controller
 * Handles routes for seller verification process
 */

import { Request, Response } from 'express';
import { storage } from '../storage';
import { z } from 'zod';
import { insertSellerVerificationSchema } from '@shared/schema';
import { sendVerificationSubmissionEmail, sendVerificationStatusEmail } from '../email/notifications';

// Verification submission schema with address transformed from flat structure
const verificationSubmissionSchema = z.object({
  fullName: z.string().min(3),
  dateOfBirth: z.string(),
  documentType: z.enum(["passport", "drivers_license", "national_id"]),
  documentId: z.string().min(5),
  documentExpiry: z.string().optional(),
  identityDocumentUrl: z.string().min(1),
  address: z.object({
    line1: z.string().min(3),
    line2: z.string().optional(),
    city: z.string().min(2),
    state: z.string().min(2),
    postalCode: z.string().min(3),
    country: z.string().min(2),
    phone: z.string().optional(),
  }),
  addressDocumentUrl: z.string().min(1),
  inventoryPhotoUrl: z.string().min(1),
  notes: z.string().optional(),
});

type VerificationSubmission = z.infer<typeof verificationSubmissionSchema>;

/**
 * Get verification status for the current user
 * @param req Request object
 * @param res Response object
 */
export async function getVerificationStatus(req: Request, res: Response) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  try {
    const verification = await storage.getSellerVerificationByUserId(req.user.id);
    
    if (!verification) {
      return res.status(404).json({ error: 'No verification found for this user' });
    }
    
    res.json(verification);
  } catch (error) {
    console.error('Error getting verification status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Submit a new seller verification
 * @param req Request with verification data
 * @param res Response object
 */
export async function submitVerification(req: Request, res: Response) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  try {
    // Validate request body
    const result = verificationSubmissionSchema.safeParse(req.body);
    
    if (!result.success) {
      return res.status(400).json({ error: 'Invalid verification data', details: result.error.format() });
    }
    
    const data = result.data;
    
    // Check if user already has a verification
    const existingVerification = await storage.getSellerVerificationByUserId(req.user.id);
    
    if (existingVerification && existingVerification.status === 'pending') {
      return res.status(400).json({ error: 'You already have a pending verification' });
    }
    
    // Create verification record
    const verification = await storage.createSellerVerification({
      userId: req.user.id,
      fullName: data.fullName,
      dateOfBirth: data.dateOfBirth,
      documentType: data.documentType,
      documentId: data.documentId,
      documentExpiry: data.documentExpiry,
      address: data.address,
      identityDocumentUrl: data.identityDocumentUrl,
      addressDocumentUrl: data.addressDocumentUrl,
      inventoryPhotoUrl: data.inventoryPhotoUrl,
      notes: data.notes,
    });
    
    // Create a notification for the user
    await storage.createNotification({
      userId: req.user.id,
      title: 'Verification Submitted',
      message: 'Your seller verification has been submitted and is pending review.',
      type: 'system',
    });
    
    // Send email notification to admin
    await sendVerificationSubmissionEmail(verification);
    
    res.status(201).json(verification);
  } catch (error) {
    console.error('Error submitting verification:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// Admin routes below - these should be protected with admin middleware

/**
 * Get all pending verifications
 * @param req Request object
 * @param res Response object
 */
export async function getPendingVerifications(req: Request, res: Response) {
  if (!req.isAuthenticated() || !req.user.isAdmin) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  
  try {
    const verifications = await storage.getPendingSellerVerifications();
    
    // For each verification, add user data
    const verificationsWithUsers = await Promise.all(
      verifications.map(async (verification) => {
        const user = await storage.getUser(verification.userId);
        return { ...verification, user };
      })
    );
    
    res.json(verificationsWithUsers);
  } catch (error) {
    console.error('Error getting pending verifications:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Approve a seller verification
 * @param req Request with verification ID
 * @param res Response object
 */
export async function approveVerification(req: Request, res: Response) {
  if (!req.isAuthenticated() || !req.user.isAdmin) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  
  const { id } = req.params;
  const verificationId = parseInt(id);
  
  if (isNaN(verificationId)) {
    return res.status(400).json({ error: 'Invalid verification ID' });
  }
  
  try {
    // Get the verification first to check if it exists
    const verification = await storage.getSellerVerification(verificationId);
    
    if (!verification) {
      return res.status(404).json({ error: 'Verification not found' });
    }
    
    if (verification.status !== 'pending') {
      return res.status(400).json({ error: 'Verification is not pending' });
    }
    
    // Approve the verification
    const updatedVerification = await storage.approveSellerVerification(verificationId, req.user.id);
    
    if (!updatedVerification) {
      return res.status(500).json({ error: 'Failed to approve verification' });
    }
    
    // Get user email to send notification
    const user = await storage.getUser(verification.userId);
    
    if (user && user.email) {
      // Send email notification to user
      await sendVerificationStatusEmail(updatedVerification, user.email);
    }
    
    res.json(updatedVerification);
  } catch (error) {
    console.error('Error approving verification:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Reject a seller verification
 * @param req Request with verification ID and reason
 * @param res Response object
 */
export async function rejectVerification(req: Request, res: Response) {
  if (!req.isAuthenticated() || !req.user.isAdmin) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  
  const { id } = req.params;
  const verificationId = parseInt(id);
  
  if (isNaN(verificationId)) {
    return res.status(400).json({ error: 'Invalid verification ID' });
  }
  
  // Validate request body
  const { reason } = req.body;
  
  if (!reason || typeof reason !== 'string' || reason.trim().length === 0) {
    return res.status(400).json({ error: 'Rejection reason is required' });
  }
  
  try {
    // Get the verification first to check if it exists
    const verification = await storage.getSellerVerification(verificationId);
    
    if (!verification) {
      return res.status(404).json({ error: 'Verification not found' });
    }
    
    if (verification.status !== 'pending') {
      return res.status(400).json({ error: 'Verification is not pending' });
    }
    
    // Reject the verification
    const updatedVerification = await storage.rejectSellerVerification(verificationId, req.user.id, reason.trim());
    
    if (!updatedVerification) {
      return res.status(500).json({ error: 'Failed to reject verification' });
    }
    
    // Get user email to send notification
    const user = await storage.getUser(verification.userId);
    
    if (user && user.email) {
      // Send email notification to user
      await sendVerificationStatusEmail(updatedVerification, user.email);
    }
    
    res.json(updatedVerification);
  } catch (error) {
    console.error('Error rejecting verification:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}