import { useState, useEffect } from 'react';
import { Blocks, Copy, Check, Circle } from 'lucide-react';
import { CONTRACT_ADDRESS } from '../abi/OpenLend';
import { getSystemStatus } from '../services/api';
import { truncateAddress } from '../utils/format';

export default function BlockchainBadge() {
  const [copied, setCopied] = useState(false);
  const [online, setOnline] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        const res = await getSystemStatus();
        if (mounted) {
          setOnline(Boolean(res.blockchain?.reachable));
        }
      } catch {
        if (mounted) setOnline(false);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    check();
    const interval = setInterval(check, 10000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const handleCopy = () => {
    if (!CONTRACT_ADDRESS) return;
    navigator.clipboard.writeText(CONTRACT_ADDRESS);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center gap-2 text-xs bg-slate-900/90 border border-slate-800 rounded-full px-3 py-1 shadow-sm">
      <div className="flex items-center gap-1.5" title={online ? "Connected to Anvil Node (Port 8545)" : "Anvil Node Offline"}>
        <span className="relative flex h-2 w-2">
          {online && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              online ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
        </span>
        <span className="text-slate-400 font-medium">
          {loading ? 'Connecting…' : online ? 'Anvil 31337' : 'Offline'}
        </span>
      </div>

      {CONTRACT_ADDRESS && (
        <>
          <span className="text-slate-700">|</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 font-mono text-slate-400 hover:text-indigo-400 transition-colors"
            title="Click to copy OpenLend Contract Address"
          >
            <span>{truncateAddress(CONTRACT_ADDRESS)}</span>
            {copied ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3 opacity-60 hover:opacity-100" />
            )}
          </button>
        </>
      )}
    </div>
  );
}
