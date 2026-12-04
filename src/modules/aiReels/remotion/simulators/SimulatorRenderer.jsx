import React from 'react';
import { ArchitectureFlowGraph } from '../ArchitectureFlowGraph.jsx';
import { CacheTtlVisualizer } from '../CacheTtlVisualizer.jsx';
import { ServerConnectionVisualizer } from '../ServerConnectionVisualizer.jsx';
import { BarComparisonChart } from './BarComparisonChart.jsx';
import { StatCounterSimulator } from './ScaleSimulators.jsx';
import { PhoneUiSimulator } from './PhoneUiSimulator.jsx';
import { SequenceFlowSimulator } from './SequenceFlowSimulator.jsx';
import { TokenBucketSimulator } from './TokenBucketSimulator.jsx';
import {
  LiveDataTableSimulator,
  NodeClusterSimulator,
} from './SystemsSimulators.jsx';
import {
  CodeInspectorSimulator,
  InterviewDialogueSimulator,
  KineticRecapSimulator,
} from './DeveloperSimulators.jsx';

const SIMULATOR_MAP = {
  phone_ui: PhoneUiSimulator,
  token_bucket: TokenBucketSimulator,
  architecture_flow: ArchitectureFlowGraph,
  sequence_flow: SequenceFlowSimulator,
  cache_ttl: CacheTtlVisualizer,
  stat_counter: StatCounterSimulator,
  resource_gauge: ServerConnectionVisualizer,
  live_data_table: LiveDataTableSimulator,
  node_cluster: NodeClusterSimulator,
  bar_comparison: BarComparisonChart,
  code_inspector: CodeInspectorSimulator,
  interview_dialogue: InterviewDialogueSimulator,
  kinetic_recap: KineticRecapSimulator,
};

/**
 * Maps legacy `motionPlan.items` / `problemItems` / `solutionItems` cleanly if a job
 * was created without `visualizerData`, ensuring backward compatibility.
 */
const deriveLegacySimulatorProps = (motionPlan = {}) => {
  const items = Array.isArray(motionPlan.items) ? motionPlan.items : [];
  const sceneType = motionPlan.sceneType;

  if (sceneType === 'comparison_split') {
    const prob = motionPlan.problemItems?.[0] || items[0] || {};
    const sol = motionPlan.solutionItems?.[0] || items[1] || {};
    return {
      visualizerType: 'bar_comparison',
      data: {
        chartTitle: motionPlan.headline,
        beforeLabel: prob.title || 'Before',
        beforeValue: 1000,
        beforeDisplay: prob.badge || 'SLOW',
        afterLabel: sol.title || 'After',
        afterValue: 100,
        afterDisplay: sol.badge || 'FAST',
        multiplierBadge: motionPlan.connectorLabel || 'OPTIMIZED',
      },
    };
  }

  if (sceneType === 'lookup_table') {
    return {
      visualizerType: 'live_data_table',
      data: {
        tableTitle: motionPlan.pillTag || 'STATE TABLE',
        columns: ['key', 'detail', 'status'],
        rows: items.slice(0, 4).map((it, idx) => ({
          cells: [it.title, it.subtitle || '-', it.badge || 'ACTIVE'],
          highlight: idx === 0,
          strike: it.accent === 'red',
        })),
      },
    };
  }

  if (sceneType === 'recap_list') {
    return {
      visualizerType: 'kinetic_recap',
      data: {
        steps: items.slice(0, 4).map((it, idx) => ({
          number: String(idx + 1).padStart(2, '0'),
          title: it.title,
          subtitle: it.subtitle,
          badge: it.badge,
        })),
        ctaLabel: 'KEY TAKEAWAYS',
        questionText: motionPlan.takeaway || '',
      },
    };
  }

  return {
    visualizerType: 'code_inspector',
    data: {
      filename: `${String(motionPlan.pillTag || 'trace').toLowerCase().replace(/\s+/g, '_')}.log`,
      lines: items.slice(0, 5).map((it) => `${it.title}: ${it.subtitle || it.badge || 'OK'}`),
      highlightLine: 0,
      statusBadge: motionPlan.connectorLabel || 'ACTIVE',
      statusTone: 'info',
    },
  };
};

/**
 * Uniform dispatcher rendering the scene's 3-beat interactive UI Simulator.
 */
export const SimulatorRenderer = ({ motionPlan, frame, sceneFrames, theme, sceneText = '' }) => {
  const explicitType = motionPlan?.visualizerType;
  const hasExplicit = explicitType && SIMULATOR_MAP[explicitType] && motionPlan?.visualizerData;

  const resolved = hasExplicit
    ? { visualizerType: explicitType, data: motionPlan.visualizerData }
    : deriveLegacySimulatorProps(motionPlan);

  const Component = SIMULATOR_MAP[resolved.visualizerType] || CodeInspectorSimulator;
  const fullSceneText = [motionPlan?.headline, motionPlan?.takeaway, sceneText].filter(Boolean).join(' ');

  return (
    <Component
      data={resolved.data || {}}
      frame={frame}
      sceneFrames={sceneFrames}
      theme={theme}
      sceneText={fullSceneText}
    />
  );
};
