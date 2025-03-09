/**
 * Email notification service for seller verifications
 * Note: In a production environment, this would use a real email service (SendGrid, Mailgun, etc.)
 * For now, this simulates email sending by logging to the console
 */

import { SellerVerification } from "@shared/schema";

/**
 * Send email notification for new seller verification submission
 * @param verification The seller verification submission
 * @param recipientEmail Email address to send notification to
 */
export async function sendVerificationSubmissionEmail(
  verification: SellerVerification,
  recipientEmail: string = "adam@sportofbusiness.com" // Default admin email
): Promise<void> {
  // Format the address for display
  const formattedAddress = `${verification.address.line1}${verification.address.line2 ? ', ' + verification.address.line2 : ''}, ${verification.address.city}, ${verification.address.state} ${verification.address.postalCode}, ${verification.address.country}`;
  
  // Create email content
  const emailSubject = `New Seller Verification: ${verification.fullName}`;
  const emailContent = `
A new seller verification has been submitted and requires your review.

Verification ID: ${verification.id}
Submitted: ${new Date(verification.submittedAt).toLocaleString()}

Seller Information:
- Name: ${verification.fullName}
- Date of Birth: ${new Date(verification.dateOfBirth).toLocaleDateString()}
- User ID: ${verification.userId}

Document Information:
- Type: ${verification.documentType}
- Document ID: ${verification.documentId}
${verification.documentExpiry ? `- Expiry: ${new Date(verification.documentExpiry).toLocaleDateString()}` : ''}

Address:
${formattedAddress}

To review this verification, please log in to the admin dashboard:
https://bricktrax.com/admin/verifications

Thank you,
BrickTrax Verification System
`;

  // In a real system, this would send an actual email
  // For now, we'll log it to the console
  console.log(`[EMAIL NOTIFICATION] Would send email to ${recipientEmail}:`);
  console.log(`Subject: ${emailSubject}`);
  console.log(`Content:\n${emailContent}`);

  // In production, uncomment and configure this:
  /*
  const emailService = new EmailService();
  await emailService.sendEmail({
    to: recipientEmail,
    subject: emailSubject,
    text: emailContent,
    // html: htmlContent, // Could also send HTML version
  });
  */
}

/**
 * Send email notification for verification status update
 * @param verification The updated verification
 * @param userEmail The user's email address
 */
export async function sendVerificationStatusEmail(
  verification: SellerVerification,
  userEmail: string
): Promise<void> {
  let emailSubject = "";
  let emailContent = "";

  if (verification.status === "approved") {
    emailSubject = "Your Seller Verification Has Been Approved!";
    emailContent = `
Hello ${verification.fullName},

Congratulations! Your seller verification has been approved.

You can now list items for sale in the BrickTrax marketplace. To get started, visit your collection and select the items you'd like to sell.

Thank you for being a part of our community!

Best regards,
The BrickTrax Team
`;
  } else if (verification.status === "rejected") {
    emailSubject = "Your Seller Verification Requires Attention";
    emailContent = `
Hello ${verification.fullName},

We've reviewed your seller verification submission and unfortunately, we cannot approve it at this time.

Reason: ${verification.rejectionReason || "Your submission did not meet our requirements."}

You can resubmit your verification with the necessary corrections by visiting your account settings.

If you have any questions, please feel free to contact our support team.

Best regards,
The BrickTrax Team
`;
  }

  // In a real system, this would send an actual email
  console.log(`[EMAIL NOTIFICATION] Would send email to ${userEmail}:`);
  console.log(`Subject: ${emailSubject}`);
  console.log(`Content:\n${emailContent}`);

  // In production, uncomment and configure this:
  /*
  const emailService = new EmailService();
  await emailService.sendEmail({
    to: userEmail,
    subject: emailSubject,
    text: emailContent,
    // html: htmlContent, // Could also send HTML version
  });
  */
}