/**
 * SMS Dispatcher Security Stub
 * Path: /src/lib/smsNotifier.ts
 *
 * Implements SMS distribution for newly generated daily codes
 * adhering to Ethiopia communications payload budgets.
 */

export interface SMSResponse {
  success: boolean;
  messageId?: string;
  recipient: string;
  error?: string;
}

/**
 * Dispatch newly rotated code to an active agent via mock Africa's Talking SMS API gateway
 */
export async function sendCodeSMS(
  phoneNumber: string,
  agentName: string,
  newCode: string,
  expiresAtStr: string
): Promise<SMSResponse> {
  const cleanPhone = phoneNumber.trim();
  
  // Format standard SMS body
  const smsBody = `Selam ${agentName}, your daily Mangad ET referral code is: ${newCode}. Active until midnight (${expiresAtStr}). Recruit clients (50 ETB commission) & drivers (75 ETB commission). For support call 0911277109.`;

  console.log(`[SMS Gateway - Africa's Talking] Preparing payload for ${cleanPhone}...`);
  console.log(`[SMS Content] "${smsBody}"`);

  try {
    // Simulate real network request latencies
    await new Promise(resolve => setTimeout(resolve, 400));
    
    // In production, this would make an HTTPS call:
    // fetch('https://api.africastalking.com/version1/messaging', { ... })

    return {
      success: true,
      messageId: `AT-MSG-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      recipient: cleanPhone
    };
  } catch (error: any) {
    console.error(`[SMS Error] Failed delivery to ${cleanPhone}:`, error);
    return {
      success: false,
      recipient: cleanPhone,
      error: error?.message || String(error)
    };
  }
}
