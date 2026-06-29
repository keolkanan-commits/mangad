/**
 * CSV Export Utility - Daily Commission and Agent Recruitment Audits
 * Path: /src/lib/dailyReportExport.ts
 */

import { AgentRecord } from './referralAdminActions';

/**
 * Downloads a structured CSV spreadsheet report of active agent performance metrics.
 */
export function exportDailyCommissionReport(agents: AgentRecord[]): void {
  const headers = [
    "Agent ID",
    "Agent Name",
    "Assigned Town Center",
    "Active Referral Code",
    "Status Flag",
    "Daily Deposit Confirmed",
    "Registrations Today",
    "Commission Owed Today (ETB)"
  ];

  const rows = [headers.join(",")];

  agents.forEach(agent => {
    const status = agent.codeActive ? "ACTIVE" : "INACTIVE";
    const deposit = agent.depositConfirmedToday ? "YES (CONFIRMED)" : "NO (LOCKED)";
    const registrations = agent.todaysRegistrations || 0;
    const commission = agent.commissionOwed || 0;

    const row = [
      `"${agent.agentId}"`,
      `"${agent.name.replace(/"/g, '""')}"`,
      `"${agent.town}"`,
      `"${agent.todaysCode}"`,
      `"${status}"`,
      `"${deposit}"`,
      `${registrations}`,
      `${commission}.00`
    ];
    rows.push(row.join(","));
  });

  // Calculate aggregation line
  const totalRegistrations = agents.reduce((sum, a) => sum + (a.todaysRegistrations || 0), 0);
  const totalCommissions = agents.reduce((sum, a) => sum + (a.commissionOwed || 0), 0);
  
  const summationRow = [
    `"LEDGER_SUMMATION"`,
    `"GRAND TOTALS"`,
    `""`,
    `""`,
    `""`,
    `""`,
    `${totalRegistrations}`,
    `${totalCommissions}.00`
  ];
  rows.push(summationRow.join(","));

  const csvContent = rows.join("\n");
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const formattedDate = new Date().toISOString().split('T')[0];
  const filename = `mng_agent_commission_ledger_${formattedDate}.csv`;

  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  
  link.click();
  document.body.removeChild(link);
  
  console.log(`[CSV Export] Generated commission log reporting package saved as: ${filename}`);
}
