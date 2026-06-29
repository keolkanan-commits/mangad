import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, ToggleLeft, ToggleRight, CheckCircle2, XCircle, Search, 
  RefreshCw, FileText, Ban, Power, Copy, DollarSign, Users, Award, Ticket, Landmark
} from 'lucide-react';
import { 
  getGlobalReferralSettings, setGlobalReferralSettings, getAgentsList, 
  submitAgentDeposit, deactivateAgentCode, renewAgentCode, bulkRenewAllCodes, 
  bulkDeactivateAllCodes, AgentRecord, ReferralSystemSettings 
} from '../../lib/referralAdminActions';
import { exportDailyCommissionReport } from '../../lib/dailyReportExport';

export default function AdminReferralDashboard() {
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [settings, setSettings] = useState<ReferralSystemSettings>({ enabled: false });
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [togglingGate, setTogglingGate] = useState<boolean>(false);
  const [workingAgentId, setWorkingAgentId] = useState<string | null>(null);
  const [alert, setAlert] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const fetchReferralsData = async () => {
    try {
      setLoading(true);
      const activeSettings = await getGlobalReferralSettings();
      const agentsList = await getAgentsList();
      setSettings(activeSettings);
      setAgents(agentsList);
    } catch (e: any) {
      console.error(e);
      triggerAlert('error', 'Failed loading referral ledger metadata');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReferralsData();
  }, []);

  const triggerAlert = (type: 'success' | 'error', text: string) => {
    setAlert({ type, text });
    setTimeout(() => setAlert(null), 5000);
  };

  // Toggle Global Referral Requirement
  const handleToggleGate = async () => {
    try {
      setTogglingGate(true);
      const targetState = !settings.enabled;
      await setGlobalReferralSettings(targetState);
      setSettings({ enabled: targetState });
      triggerAlert('success', `Global Registration Referral Gate flipped ${targetState ? "ON" : "OFF"}`);
    } catch (err: any) {
      triggerAlert('error', 'Failed changing global referral gate constraint');
    } finally {
      setTogglingGate(false);
    }
  };

  // Deposit confirmation gating unlock or release
  const handleToggleDeposit = async (agentId: string, currentStatus: boolean) => {
    try {
      setWorkingAgentId(agentId);
      const list = await submitAgentDeposit(agentId, !currentStatus);
      setAgents(list);
      triggerAlert('success', `Deposit state updated for ${agentId}. Daily code status recalculated.`);
    } catch (e) {
      triggerAlert('error', `Failed editing deposit record for ${agentId}`);
    } finally {
      setWorkingAgentId(null);
    }
  };

  // Code deactivation
  const handleDeactivate = async (agentId: string) => {
    try {
      setWorkingAgentId(agentId);
      const list = await deactivateAgentCode(agentId);
      setAgents(list);
      triggerAlert('success', `Referral code revoked for agent record: ${agentId}`);
    } catch (e) {
      triggerAlert('error', `Failed deactivating code for ${agentId}`);
    } finally {
      setWorkingAgentId(null);
    }
  };

  // Code Individual manual renew
  const handleRenew = async (agentId: string) => {
    try {
      setWorkingAgentId(agentId);
      const list = await renewAgentCode(agentId);
      setAgents(list);
      triggerAlert('success', `Successfully regenerated daily randomized referral code for ${agentId}`);
    } catch (e) {
      triggerAlert('error', `Failed regenerating referral code for agent: ${agentId}`);
    } finally {
      setWorkingAgentId(null);
    }
  };

  // BULK OPERATIONAL COMMANDS
  const handleBulkRenew = async () => {
    if (!window.confirm("Are you sure you want to BULK RENEW all 80 field agent codes? This releases all lockouts and issues fresh 24-hr codes.")) return;
    try {
      setLoading(true);
      const list = await bulkRenewAllCodes();
      setAgents(list);
      triggerAlert('success', "SUCCESS: All 80 agent codes generated and unlocked.");
    } catch (e) {
      triggerAlert('error', "Failed bulk code generation");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDeactivate = async () => {
    if (!window.confirm("WARNING: Are you sure you want to deactivate ALL agent codes? This immediately blocks any pending referrals!")) return;
    try {
      setLoading(true);
      const list = await bulkDeactivateAllCodes();
      setAgents(list);
      triggerAlert('success', "EMERGENCY: All 80 referral codes revoked and marked INACTIVE.");
    } catch (e) {
      triggerAlert('error', "Failed bulk deactivation");
    } finally {
      setLoading(false);
    }
  };

  // Export report
  const handleExportCSV = () => {
    exportDailyCommissionReport(agents);
    triggerAlert('success', "Daily Agent Commission spreadsheet exported successfully!");
  };

  // Copy code to clipboard helper
  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    triggerAlert('success', `Copied to clipboard: ${code}`);
  };

  // Search filter
  const filteredAgents = agents.filter(a => {
    if (!search) return true;
    const cleanSearch = search.toLowerCase();
    return (
      a.agentId.toLowerCase().includes(cleanSearch) ||
      a.name.toLowerCase().includes(cleanSearch) ||
      a.town.toLowerCase().includes(cleanSearch) ||
      (a.todaysCode && a.todaysCode.toLowerCase().includes(cleanSearch))
    );
  });

  // Aggregation Statistics
  const totalRegistrations = agents.reduce((sum, a) => sum + (a.todaysRegistrations || 0), 0);
  const totalCommissions = agents.reduce((sum, a) => sum + (a.commissionOwed || 0), 0);
  const activeCodesCount = agents.filter(a => a.codeActive).length;
  const lockedAgentsCount = agents.filter(a => !a.depositConfirmedToday).length;

  return (
    <div className="space-y-6 animate-fadeIn text-slate-100">
      
      {/* 1. Global Alert Banner */}
      {alert && (
        <div className={`p-3.5 border rounded-xl text-xs font-mono flex items-center gap-2.5 animate-scaleUp shadow-xl z-25 relative ${
          alert.type === 'success' 
            ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200' 
            : 'bg-red-950/90 border-red-500/50 text-red-200'
        }`}>
          <ShieldAlert className="w-4 h-4" />
          <span>{alert.text}</span>
        </div>
      )}

      {/* 2. Global Gate Controls Gasket Card */}
      <div className="bg-[#0F172A]/90 border border-slate-800 rounded-2xl p-6 shadow-2xl relative flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="absolute top-0 left-0 w-[5px] h-full bg-[#FFD700] rounded-l-2xl"></div>
        <div>
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#FFD700] animate-pulse" />
            <span className="text-[10px] font-mono tracking-widest text-[#FFD700] uppercase font-black">REGISTRATION LOCK DESK</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white mt-1">Global Referral Requirement Gating</h2>
          <p className="text-xs text-slate-400 font-sans mt-1 max-w-xl leading-relaxed">
            When enabled, the registration terminal blocks all Client or Driver candidates from creating accounts unless they supply a verified, non-expired referral code provided by a registered female field agent.
          </p>
        </div>

        <button
          type="button"
          disabled={togglingGate}
          onClick={handleToggleGate}
          className={`flex items-center gap-2 py-3 px-5 rounded-xl text-xs font-mono uppercase tracking-widest font-black border transition-all cursor-pointer ${
            settings.enabled 
              ? 'bg-[#FFD700] border-[#FFD700] text-slate-950 shadow-lg shadow-amber-500/10 hover:bg-[#FFE34D]' 
              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          {settings.enabled ? (
            <>
              <ToggleRight className="w-5 h-5 text-slate-950" />
              <span>Gating is ACTIVE</span>
            </>
          ) : (
            <>
              <ToggleLeft className="w-5 h-5 text-slate-400" />
              <span>Gating is OFF</span>
            </>
          )}
        </button>
      </div>

      {/* 3. Dashboard Analytics Boxes Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch font-sans">
        
        <div className="bg-[#0F172A] border border-slate-800 p-4 rounded-xl flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-[#FFD700]/10 border border-[#FFD700]/30 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-[#FFD700]" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-mono uppercase tracking-widest">Total Recruiting Actions</p>
            <p className="text-xl font-black text-white mt-0.5">{totalRegistrations} Signups</p>
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 p-4 rounded-xl flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-mono uppercase tracking-widest">Accrued Commissions</p>
            <p className="text-xl font-black text-emerald-400 mt-0.5">{totalCommissions.toLocaleString()} ETB</p>
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 p-4 rounded-xl flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-mono uppercase tracking-widest">Active Referral Codes</p>
            <p className="text-xl font-black text-blue-400 mt-0.5">{activeCodesCount} / 80 Active</p>
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 p-4 rounded-xl flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-mono uppercase tracking-widest">Pending Deposit Lockouts</p>
            <p className="text-xl font-black text-red-400 mt-0.5">{lockedAgentsCount} Agents</p>
          </div>
        </div>

      </div>

      {/* 4. Filter, Bulk Actions and Ledger controls */}
      <div className="bg-[#0F172A]/90 border border-slate-800 rounded-2xl p-5 shadow-2xl relative space-y-5">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          
          <div className="relative max-w-sm w-full">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Filter by agent code, name, id, or town center..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-[#FFD700] text-xs pb-2.5 pt-3 pl-11 pr-4 rounded-xl outline-none font-mono placeholder:text-slate-550"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleBulkRenew}
              className="px-3.5 py-2.5 bg-[#FFD700]/10 border border-[#FFD700]/30 hover:bg-[#FFD700]/20 text-[#FFD700] font-mono text-xs uppercase rounded-lg transition-all"
            >
              Renew All
            </button>
            <button
              type="button"
              onClick={handleBulkDeactivate}
              className="px-3.5 py-2.5 bg-red-950/20 border border-red-900/30 hover:bg-red-950/40 text-red-300 font-mono text-xs uppercase rounded-lg transition-all"
            >
              Lock All
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-mono text-xs uppercase rounded-lg shadow flex items-center gap-1.5 transition-all"
            >
              <FileText className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={fetchReferralsData}
              className="p-2.5 bg-slate-950 border border-slate-800 hover:border-[#FFD700] text-slate-400 hover:text-white rounded-lg transition-colors"
              title="Refresh lists"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

        </div>

        {/* 5. Clean Agent Management Table */}
        {loading ? (
          <p className="text-center font-mono text-slate-500 py-12 text-xs">Querying agent ledger metrics...</p>
        ) : filteredAgents.length === 0 ? (
          <div className="text-center py-16 text-slate-500 border border-dashed border-slate-800/80 rounded-xl">
            <Ticket className="w-8 h-8 mx-auto text-slate-700 mb-2" />
            <p className="text-xs font-mono">No field agents matched your active search query.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono font-bold uppercase text-[9px] tracking-widest pb-3">
                  <th className="py-2 px-2">Agent ID & Name</th>
                  <th className="py-2 px-2">Town</th>
                  <th className="py-2 px-2">Daily Code ( expires EAT )</th>
                  <th className="py-2 px-2 text-center">Yesterday Deposit</th>
                  <th className="py-2 px-2 text-center font-bold">Recreates Today</th>
                  <th className="py-2 px-2 text-center">Commises (ETB)</th>
                  <th className="py-2 px-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850/40 font-mono text-[11px] text-slate-300">
                {filteredAgents.map((agent) => (
                  <tr key={agent.agentId} className="hover:bg-slate-950/25 transition-colors">
                    
                    {/* ID & Name */}
                    <td className="py-3 px-2">
                      <span className="font-bold text-[#FFD700] block">{agent.agentId}</span>
                      <span className="font-sans text-xs text-white leading-tight block mt-0.5">{agent.name}</span>
                    </td>

                    {/* Town */}
                    <td className="py-3 px-2 text-slate-400 font-sans">
                      {agent.town}
                    </td>

                    {/* Code Details */}
                    <td className="py-3 px-2">
                      {agent.todaysCode ? (
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold tracking-wider font-mono text-white text-[10px] bg-slate-950 border border-slate-800 px-2.5 py-1 rounded">
                            {agent.todaysCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyCode(agent.todaysCode)}
                            className="p-1 hover:text-[#FFD700] bg-slate-950 border border-slate-800 rounded transition-colors"
                            title="Copy Code"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-red-400 text-[10px] uppercase font-bold bg-red-950/30 border border-red-900/30 px-2 py-0.5 rounded">
                          LOCKED
                        </span>
                      )}
                    </td>

                    {/* Deposit check */}
                    <td className="py-3 px-2 text-center">
                      <button
                        type="button"
                        disabled={workingAgentId === agent.agentId}
                        onClick={() => handleToggleDeposit(agent.agentId, agent.depositConfirmedToday)}
                        className={`inline-flex items-center gap-1 justify-center px-2.5 py-1 text-[9px] font-bold uppercase border rounded-md transition-all ${
                          agent.depositConfirmedToday
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                            : 'bg-red-500/10 border-red-500/20 text-red-400'
                        }`}
                      >
                        {agent.depositConfirmedToday ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>DEPOSITED</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3 text-red-400" />
                            <span>UNPAID LOCK</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Code Status */}
                    <td className="py-3 px-2 text-center">
                      <span className={`inline-block border text-[8px] font-bold px-2 py-0.5 rounded-sm uppercase tracking-wide ${
                        agent.codeActive 
                          ? 'bg-emerald-950/35 border-emerald-500/25 text-emerald-300' 
                          : 'bg-red-950/35 border-red-500/25 text-red-300'
                      }`}>
                        {agent.codeActive ? "Active" : "Locked"}
                      </span>
                    </td>

                    {/* Commises */}
                    <td className="py-3 px-2 text-center text-white">
                      <span className="font-bold">{agent.todaysRegistrations || 0}</span>
                      <span className="text-slate-500 text-[9px] block">({agent.commissionOwed || 0} ETB)</span>
                    </td>

                    {/* Individual Actions */}
                    <td className="py-3 px-2 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={workingAgentId === agent.agentId}
                          onClick={() => handleRenew(agent.agentId)}
                          className="px-2 py-1 bg-slate-950 hover:bg-[#FFD700] text-slate-430 hover:text-slate-950 border border-slate-800 hover:border-[#FFD700] rounded text-[9px] uppercase transition-all"
                          title="Generate/Renew code"
                        >
                          Renew
                        </button>
                        {agent.codeActive && (
                          <button
                            type="button"
                            disabled={workingAgentId === agent.agentId}
                            onClick={() => handleDeactivate(agent.agentId)}
                            className="p-1 text-red-400 hover:bg-red-500/10 rounded border border-transparent hover:border-red-900/30"
                            title="Invalidate/Deactivate Code"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

    </div>
  );
}
