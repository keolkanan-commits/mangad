/**
 * Code Generator Utility
 * Path: /src/lib/codeGenerator.ts
 *
 * Implements town-encoding and predictable daily updated referral code format:
 * 'MNG-[TOWN_PART]-[AGENT_NUMBER]-[DATE_SUFFIX]'
 * Example: MNG-ADD-01-0619 (Addis Ababa, Agent 1, June 19)
 */

export const TOWN_PREFIX_MAP: Record<string, string> = {
  "Addis Ababa": "ADD",
  "Asela": "ASE",
  "Awash": "AWA",
  "Dire Dawa": "DIR",
  "Adama": "ADA",
  "Bahir Dar": "BAH",
  "Hawassa": "HAW",
  "Mekelle": "MEK",
  "Gondar": "GON",
  "Jimma": "JIM"
};

/**
 * Get current date string formatted as MMDD in Ethiopia Time (UTC+3)
 */
export function getEthiopiaDateSuffix(dateInput?: Date): string {
  const date = dateInput || new Date();
  
  // Calculate Ethiopia time (UTC+3)
  const utc = date.getTime() + (date.getTimezoneOffset() * 60000);
  const eatOffset = 3 * 3600000;
  const eatDate = new Date(utc + eatOffset);

  const month = String(eatDate.getMonth() + 1).padStart(2, '0');
  const day = String(eatDate.getDate()).padStart(2, '0');
  
  return `${month}${day}`;
}

/**
 * Generate a referral code for a specific agent
 */
export function generateReferralCodeForAgent(
  agentNumber: number,
  town: string,
  dateInput?: Date
): string {
  const prefix = TOWN_PREFIX_MAP[town] || "GEN";
  const agentNumStr = String(agentNumber).padStart(2, '0');
  const dateSuffix = getEthiopiaDateSuffix(dateInput);
  
  return `MNG-${prefix}-${agentNumStr}-${dateSuffix}`;
}

/**
 * Parse an existing code to extract token properties
 */
export function parseReferralCode(code: string) {
  const parts = code.split('-');
  if (parts.length !== 4 || parts[0] !== 'MNG') {
    return null;
  }
  
  const prefix = parts[1];
  const agentNum = parseInt(parts[2], 10);
  const dateSuffix = parts[3];
  
  // Find town by prefix
  const town = Object.keys(TOWN_PREFIX_MAP).find(k => TOWN_PREFIX_MAP[k] === prefix) || "Unknown Town";
  
  return {
    prefix,
    agentNumber: agentNum,
    dateSuffix,
    town
  };
}
