'use client';

import React, { useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { MachineGrid } from '@/components/machine/MachineGrid';
import { loadFleet, applyMachineSensorUpdate } from '@/store/actions/machineActions';
import { useWebSocket } from '@/hooks/useWebSocket';
import type { WsEvent } from '@/types/events';

// TODO: Import Person 2's components when they exist.
// import { AgentLogPanel } from '@/components/agents/AgentLogPanel';
// import { EscalationBanner } from '@/components/escalation/EscalationBanner';
// import { InventoryTable } from '@/components/inventory/InventoryTable';

function DashboardPage() {
  // Load fleet data on mount.
  useEffect(() => { loadFleet(); }, []);

  // Route WebSocket events into the store.
  const handleWsEvent = useCallback((event: WsEvent) => {
    if (event.type === 'SENSOR_UPDATE') {
      applyMachineSensorUpdate(event);
    }
    // Person 2 handles AGENT_ACTION, ESCALATION_PLACED, INCIDENT_RESOLVED, SUPERVISOR_RESPONSE
  }, []);

  useWebSocket(handleWsEvent);

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Machine fleet grid — Person 1 */}
        <MachineGrid />

        {/* Person 2 panels — import-only, do not implement here */}
        {/* <EscalationBanner /> */}
        {/* <AgentLogPanel /> */}
        {/* <InventoryTable /> */}
      </div>
    </DashboardLayout>
  );
}

export default DashboardPage;
