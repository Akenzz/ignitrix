'use client';

import React, { useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { MachineGrid } from '@/components/machine/MachineGrid';
import { loadFleet, applyMachineSensorUpdate } from '@/store/actions/machineActions';
import { useWebSocket } from '@/hooks/useWebSocket';
import type { WsEvent } from '@/types/events';

// TODO: Uncomment when Person 2 implements these components.
// import { AgentLogPanel }    from '@/components/agents/AgentLogPanel';
// import { EscalationBanner } from '@/components/escalation/EscalationBanner';
// import { InventoryTable }   from '@/components/inventory/InventoryTable';

function DashboardPage() {
  useEffect(() => { loadFleet(); }, []);

  const handleWsEvent = useCallback((event: WsEvent) => {
    if (event.type === 'SENSOR_UPDATE') applyMachineSensorUpdate(event);
    // AGENT_ACTION, ESCALATION_PLACED, INCIDENT_RESOLVED, SUPERVISOR_RESPONSE
    // handled by Person 2's store actions.
  }, []);

  useWebSocket(handleWsEvent);

  return (
    <DashboardLayout
      banner={
        // TODO: Replace null with <EscalationBanner /> when Person 2 ships it.
        null
      }
    >
      <MachineGrid />
    </DashboardLayout>
  );
}

export default DashboardPage;
