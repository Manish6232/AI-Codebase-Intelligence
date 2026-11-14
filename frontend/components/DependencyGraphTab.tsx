import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  Network, 
  Search, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  FileCode, 
  ShieldAlert, 
  ArrowRight, 
  Grid, 
  FolderTree, 
  Server,
  Laptop,
  FolderGit2
} from 'lucide-react';
import { Repository, GraphData, GraphNode } from '../app/types';

interface DependencyGraphTabProps {
  currentRepo: Repository | null;
  onSelectNode: (filePath: string) => void;
  onAnalyzeImpact: (filePath: string) => void;
}

const LANGUAGE_CONFIG: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  javascript: { bg: '#1c1917', border: '#eab308', text: '#fef08a', dot: '#facc15' },
  typescript: { bg: '#0f172a', border: '#3b82f6', text: '#bfdbfe', dot: '#60a5fa' },
  python: { bg: '#052e16', border: '#22c55e', text: '#bbf7d0', dot: '#4ade80' },
  json: { bg: '#431407', border: '#ea580c', text: '#fed7aa', dot: '#fb923c' },
  yaml: { bg: '#2e1065', border: '#a855f7', text: '#e9d5ff', dot: '#c084fc' },
  markdown: { bg: '#1e1b4b', border: '#6366f1', text: '#c7d2fe', dot: '#818cf8' },
  dockerfile: { bg: '#083344', border: '#06b6d4', text: '#cffafe', dot: '#22d3ee' },
  css: { bg: '#500724', border: '#ec4899', text: '#fbcfe8', dot: '#f472b6' },
  html: { bg: '#431407', border: '#f97316', text: '#ffedd5', dot: '#fb923c' },
  text: { bg: '#0f172a', border: '#64748b', text: '#f1f5f9', dot: '#94a3b8' },
};

interface ZoneBox {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  nodeCount: number;
}

export const DependencyGraphTab: React.FC<DependencyGraphTabProps> = ({
  currentRepo,
  onSelectNode,
  onAnalyzeImpact,
}) => {
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [activeGroupFilter, setActiveGroupFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'canvas' | 'hierarchy'>('canvas');

  // Pan & Zoom Canvas State
  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState({ x: 50, y: 50 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!currentRepo) return;
    setLoading(true);
    fetch(`/api/v1/graph/${currentRepo.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.graph) {
          setGraphData(data.graph);
          if (data.graph.nodes && data.graph.nodes.length > 0) {
            setSelectedNode(data.graph.nodes[0]);
          }
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [currentRepo]);

  // Extract distinct groups / folders
  const groups = useMemo(() => {
    if (!graphData) return [];
    const set = new Set<string>();
    graphData.nodes.forEach((n) => {
      const parts = n.path.split('/');
      if (parts.length > 1) {
        set.add(parts[0]);
      } else {
        set.add('root');
      }
    });
    return Array.from(set).sort();
  }, [graphData]);

  // Filtered nodes
  const filteredNodes = useMemo(() => {
    if (!graphData) return [];
    return graphData.nodes.filter((n) => {
      const matchesSearch = n.path.toLowerCase().includes(searchTerm.toLowerCase());
      const nodeGroup = n.path.includes('/') ? n.path.split('/')[0] : 'root';
      const matchesGroup = activeGroupFilter === 'all' || nodeGroup === activeGroupFilter;
      return matchesSearch && matchesGroup;
    });
  }, [graphData, searchTerm, activeGroupFilter]);

  // Dynamic Non-Overlapping Layout (Auto-fits to view whether all or filtered!)
  const { nodePositions, zones, bounds } = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const zoneList: ZoneBox[] = [];

    if (!graphData || filteredNodes.length === 0) {
      return { nodePositions: pos, zones: zoneList, bounds: { minX: 0, maxX: 800, minY: 0, maxY: 500 } };
    }

    // Group ONLY filteredNodes
    const groupBuckets: Record<string, GraphNode[]> = {};
    filteredNodes.forEach((n) => {
      const g = n.path.includes('/') ? n.path.split('/')[0] : 'root';
      if (!groupBuckets[g]) groupBuckets[g] = [];
      groupBuckets[g].push(n);
    });

    const CARD_W = 140;
    const CARD_H = 36;
    const GAP_X = 156;
    const GAP_Y = 50;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    // Case 1: A specific module filter is selected (e.g. /backend or /frontend or /root)
    if (activeGroupFilter !== 'all') {
      const gNodes = groupBuckets[activeGroupFilter] || filteredNodes;
      const count = gNodes.length;
      const cols = count > 12 ? 3 : 2;
      const rows = Math.ceil(count / cols);

      const zoneW = cols * GAP_X + 28;
      const zoneH = rows * GAP_Y + 46;
      const startX = 40;
      const startY = 40;

      let title = activeGroupFilter.toUpperCase();
      if (activeGroupFilter === 'backend') title = 'BACKEND (API, Models & Routes)';
      if (activeGroupFilter === 'frontend') title = 'FRONTEND (UI & Components)';
      if (activeGroupFilter === 'root') title = 'ROOT CONFIG & INFRA';

      zoneList.push({
        id: activeGroupFilter,
        title,
        x: startX,
        y: startY,
        width: zoneW,
        height: zoneH,
        nodeCount: count,
      });

      gNodes.forEach((node, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const nodeX = startX + col * GAP_X + CARD_W / 2 + 16;
        const nodeY = startY + row * GAP_Y + CARD_H / 2 + 36;

        pos.set(node.id, { x: nodeX, y: nodeY });
        minX = Math.min(minX, nodeX - CARD_W / 2);
        maxX = Math.max(maxX, nodeX + CARD_W / 2);
        minY = Math.min(minY, nodeY - CARD_H / 2);
        maxY = Math.max(maxY, nodeY + CARD_H / 2);
      });

      return {
        nodePositions: pos,
        zones: zoneList,
        bounds: { minX: Math.min(minX, 30), maxX: maxX + 30, minY: 30, maxY: maxY + 40 }
      };
    }

    // Case 2: All Modules view (Multi-tier architectural blueprint)
    // Structure:
    // Tier 1 (Top): ROOT & CONFIG (horizontal row)
    // Tier 2 (Below): BACKEND (Left) + FRONTEND (Right)
    const rootNodes = groupBuckets['root'] || [];
    const backendNodes = groupBuckets['backend'] || [];
    const frontendNodes = groupBuckets['frontend'] || [];
    const otherKeys = Object.keys(groupBuckets).filter(k => !['root', 'backend', 'frontend'].includes(k));

    let currentY = 40;

    // 1. Root Zone (Top Bar)
    if (rootNodes.length > 0) {
      const rCols = Math.min(4, Math.max(2, rootNodes.length));
      const rRows = Math.ceil(rootNodes.length / rCols);
      const rZoneW = rCols * GAP_X + 28;
      const rZoneH = rRows * GAP_Y + 44;

      zoneList.push({
        id: 'root',
        title: 'ROOT CONFIG & INFRA',
        x: 40,
        y: currentY,
        width: rZoneW,
        height: rZoneH,
        nodeCount: rootNodes.length,
      });

      rootNodes.forEach((node, idx) => {
        const col = idx % rCols;
        const row = Math.floor(idx / rCols);
        const nodeX = 40 + col * GAP_X + CARD_W / 2 + 16;
        const nodeY = currentY + row * GAP_Y + CARD_H / 2 + 34;

        pos.set(node.id, { x: nodeX, y: nodeY });
        minX = Math.min(minX, nodeX - CARD_W / 2);
        maxX = Math.max(maxX, nodeX + CARD_W / 2);
        minY = Math.min(minY, nodeY - CARD_H / 2);
        maxY = Math.max(maxY, nodeY + CARD_H / 2);
      });

      currentY += rZoneH + 45;
    }

    // 2. Main Tier: Backend on Left, Frontend on Right
    const bCols = 2;
    const bRows = Math.ceil(backendNodes.length / bCols);
    const bZoneW = bCols * GAP_X + 28;
    const bZoneH = Math.max(120, bRows * GAP_Y + 46);

    const fCols = 2;
    const fRows = Math.ceil(frontendNodes.length / fCols);
    const fZoneW = fCols * GAP_X + 28;
    const fZoneH = Math.max(120, fRows * GAP_Y + 46);

    const backendX = 40;
    const frontendX = backendX + bZoneW + 50; // 50px gap between backend and frontend

    if (backendNodes.length > 0) {
      zoneList.push({
        id: 'backend',
        title: 'BACKEND (API, Models & Routes)',
        x: backendX,
        y: currentY,
        width: bZoneW,
        height: bZoneH,
        nodeCount: backendNodes.length,
      });

      backendNodes.forEach((node, idx) => {
        const col = idx % bCols;
        const row = Math.floor(idx / bCols);
        const nodeX = backendX + col * GAP_X + CARD_W / 2 + 16;
        const nodeY = currentY + row * GAP_Y + CARD_H / 2 + 36;

        pos.set(node.id, { x: nodeX, y: nodeY });
        minX = Math.min(minX, nodeX - CARD_W / 2);
        maxX = Math.max(maxX, nodeX + CARD_W / 2);
        minY = Math.min(minY, nodeY - CARD_H / 2);
        maxY = Math.max(maxY, nodeY + CARD_H / 2);
      });
    }

    if (frontendNodes.length > 0) {
      zoneList.push({
        id: 'frontend',
        title: 'FRONTEND (UI & Components)',
        x: frontendX,
        y: currentY,
        width: fZoneW,
        height: fZoneH,
        nodeCount: frontendNodes.length,
      });

      frontendNodes.forEach((node, idx) => {
        const col = idx % fCols;
        const row = Math.floor(idx / fCols);
        const nodeX = frontendX + col * GAP_X + CARD_W / 2 + 16;
        const nodeY = currentY + row * GAP_Y + CARD_H / 2 + 36;

        pos.set(node.id, { x: nodeX, y: nodeY });
        minX = Math.min(minX, nodeX - CARD_W / 2);
        maxX = Math.max(maxX, nodeX + CARD_W / 2);
        minY = Math.min(minY, nodeY - CARD_H / 2);
        maxY = Math.max(maxY, nodeY + CARD_H / 2);
      });
    }

    // 3. Any additional custom folders
    let extraX = frontendX + fZoneW + 50;
    otherKeys.forEach(k => {
      const kNodes = groupBuckets[k];
      const kCols = 2;
      const kRows = Math.ceil(kNodes.length / kCols);
      const kW = kCols * GAP_X + 28;
      const kH = kRows * GAP_Y + 46;

      zoneList.push({
        id: k,
        title: k.toUpperCase(),
        x: extraX,
        y: currentY,
        width: kW,
        height: kH,
        nodeCount: kNodes.length,
      });

      kNodes.forEach((node, idx) => {
        const col = idx % kCols;
        const row = Math.floor(idx / kCols);
        const nodeX = extraX + col * GAP_X + CARD_W / 2 + 16;
        const nodeY = currentY + row * GAP_Y + CARD_H / 2 + 36;

        pos.set(node.id, { x: nodeX, y: nodeY });
        minX = Math.min(minX, nodeX - CARD_W / 2);
        maxX = Math.max(maxX, nodeX + CARD_W / 2);
        minY = Math.min(minY, nodeY - CARD_H / 2);
        maxY = Math.max(maxY, nodeY + CARD_H / 2);
      });

      extraX += kW + 50;
    });

    // Calculate global bounding box encompassing ALL zones and nodes
    zoneList.forEach((z) => {
      minX = Math.min(minX, z.x - 10);
      maxX = Math.max(maxX, z.x + z.width + 10);
      minY = Math.min(minY, z.y - 20); // allow room for zone title tag
      maxY = Math.max(maxY, z.y + z.height + 20);
    });

    if (minX === Infinity) {
      minX = 0; maxX = 800; minY = 0; maxY = 500;
    }

    return {
      nodePositions: pos,
      zones: zoneList,
      bounds: { minX, maxX, minY, maxY }
    };
  }, [graphData, filteredNodes, activeGroupFilter]);

  // Dynamic Auto-Fit: Centers and scales entire graph to fit perfectly in viewport
  const fitView = useCallback(() => {
    if (!containerRef.current || filteredNodes.length === 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const containerW = rect.width || containerRef.current.clientWidth || 900;
    const containerH = rect.height || containerRef.current.clientHeight || 650;

    const graphW = Math.max(100, bounds.maxX - bounds.minX);
    const graphH = Math.max(100, bounds.maxY - bounds.minY);

    const PADDING = 48; // breathing room around edges
    const availableW = Math.max(100, containerW - PADDING * 2);
    const availableH = Math.max(100, containerH - PADDING * 2);

    const scaleX = availableW / graphW;
    const scaleY = availableH / graphH;
    const bestScale = Math.min(1.0, Math.max(0.3, Math.min(scaleX, scaleY)));

    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    const newZoom = Number(bestScale.toFixed(2));
    const newPan = {
      x: Math.round(containerW / 2 - centerX * newZoom),
      y: Math.round(containerH / 2 - centerY * newZoom),
    };

    setZoom(newZoom);
    setPan(newPan);
  }, [bounds, filteredNodes.length]);

  // Auto-fit whenever graphData loads, filter changes, or search changes
  useEffect(() => {
    if (graphData && filteredNodes.length > 0) {
      const timer = setTimeout(fitView, 50);
      return () => clearTimeout(timer);
    }
  }, [graphData, activeGroupFilter, searchTerm, fitView, filteredNodes.length]);

  // Re-fit on container resize (e.g. window resize or layout change)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      fitView();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitView]);

  // Global mouse handlers for silky-smooth drag-panning
  useEffect(() => {
    if (!isDragging) return;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      setPan({
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      });
    };

    const handleGlobalMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [isDragging]);

  // Connected edges for the selected node
  const connectedNodeIds = useMemo(() => {
    if (!selectedNode || !graphData) return new Set<string>();
    const set = new Set<string>();
    graphData.edges.forEach((e) => {
      if (e.source === selectedNode.id) set.add(e.target);
      if (e.target === selectedNode.id) set.add(e.source);
    });
    return set;
  }, [selectedNode, graphData]);

  // Mouse pan initiation on canvas
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.interactive-node')) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  // Gentle, non-sensitive zoom handler
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomStep = Math.sign(e.deltaY) * -0.025;
    setZoom((prev) => Math.min(1.8, Math.max(0.25, Number((prev + zoomStep).toFixed(2)))));
  };

  // Grouped hierarchy view data
  const groupedHierarchy = useMemo(() => {
    const map: Record<string, GraphNode[]> = {};
    filteredNodes.forEach((n) => {
      const folder = n.path.includes('/')
        ? n.path.split('/').slice(0, -1).join('/')
        : 'root';
      if (!map[folder]) map[folder] = [];
      map[folder].push(n);
    });
    return map;
  }, [filteredNodes]);

  return (
    <div className="h-full flex flex-col lg:flex-row bg-[#080d1a] overflow-hidden select-none">
      {/* Main Canvas Area */}
      <div className="flex-1 flex flex-col border-r border-slate-800 relative overflow-hidden">
        {/* Controls Overlay Header */}
        <div className="p-3 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 z-20">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Network className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-100 flex items-center gap-2">
                <span>Code Architecture & Dependency Graph</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-blue-400 border border-slate-700">
                  {filteredNodes.length} nodes • {graphData?.stats.total_edges || 0} edges
                </span>
              </h3>
            </div>
          </div>

          {/* View Mode Switch & Search */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search files or modules..."
                className="bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 w-44 sm:w-56"
              />
            </div>

            {/* View Switch: Canvas vs Hierarchy */}
            <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-xs">
              <button
                onClick={() => setViewMode('canvas')}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 font-medium transition-colors ${
                  viewMode === 'canvas'
                    ? 'bg-blue-600 text-white shadow-sm font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Interactive Visual Architecture Graph"
              >
                <Grid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Graph</span>
              </button>
              <button
                onClick={() => setViewMode('hierarchy')}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 font-medium transition-colors ${
                  viewMode === 'hierarchy'
                    ? 'bg-blue-600 text-white shadow-sm font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Directory Module Architecture Hierarchy"
              >
                <FolderTree className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hierarchy</span>
              </button>
            </div>
          </div>
        </div>

        {/* Group Filter Tags Bar */}
        <div className="px-3 py-2 bg-slate-950/90 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs z-10">
          <span className="text-[11px] text-slate-500 font-semibold uppercase shrink-0 mr-1">Modules:</span>
          <button
            onClick={() => setActiveGroupFilter('all')}
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
              activeGroupFilter === 'all'
                ? 'bg-blue-600/25 text-blue-400 border border-blue-500/40 font-bold shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
            }`}
          >
            All Modules
          </button>
          {groups.map((grp) => (
            <button
              key={grp}
              onClick={() => setActiveGroupFilter(grp)}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono transition-colors shrink-0 ${
                activeGroupFilter === grp
                  ? 'bg-blue-600/25 text-blue-400 border border-blue-500/40 font-bold shadow-sm'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
              }`}
            >
              /{grp}
            </button>
          ))}
        </div>

        {/* Content Container */}
        {viewMode === 'canvas' ? (
          <div
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onWheel={handleWheel}
            className={`flex-1 relative overflow-hidden bg-[#060a14] cursor-${isDragging ? 'grabbing' : 'grab'}`}
            style={{
              backgroundImage: 'radial-gradient(circle, #1e293b 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          >
            {/* Canvas Zoom & Fit Controls Overlay (Gentle Sensitivity) */}
            <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1 bg-slate-900/95 backdrop-blur-md border border-slate-800 p-1.5 rounded-xl shadow-2xl">
              <button
                onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
                className="p-1.5 hover:bg-slate-800 text-slate-300 rounded-lg transition-colors"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono text-slate-300 px-1.5 font-bold select-none min-w-[42px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.1).toFixed(2))))}
                className="p-1.5 hover:bg-slate-800 text-slate-300 rounded-lg transition-colors"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <div className="w-[1px] h-4 bg-slate-800 my-auto mx-0.5"></div>
              <button
                onClick={fitView}
                className="px-2.5 py-1 hover:bg-slate-800 text-blue-400 rounded-lg transition-colors text-xs font-semibold flex items-center gap-1"
                title="Fit and center all modules perfectly"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fit All</span>
              </button>
            </div>

            {/* SVG Graph Canvas with inner <g> transform: NEVER CLIPS! */}
            <svg className="w-full h-full block">
              <defs>
                <marker
                  id="arrowhead-default"
                  viewBox="0 0 10 10"
                  refX="16"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
                </marker>
                <marker
                  id="arrowhead-active"
                  viewBox="0 0 10 10"
                  refX="16"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#38bdf8" />
                </marker>
              </defs>

              {/* Master <g> for Pan & Zoom: Infinite Unclipped View! */}
              <g
                transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
                style={{ transition: isDragging ? 'none' : 'transform 0.08s ease-out' }}
              >
                {/* Architectural Zone Boundaries (Backend, Frontend, Root) */}
                {zones.map((zone) => (
                  <g key={zone.id}>
                    {/* Zone Background Box */}
                    <rect
                      x={zone.x}
                      y={zone.y}
                      width={zone.width}
                      height={zone.height}
                      rx="16"
                      fill="#0b1329"
                      fillOpacity="0.75"
                      stroke="#1e293b"
                      strokeWidth="1.5"
                      strokeDasharray="6,4"
                    />
                    {/* Zone Title Header */}
                    <rect
                      x={zone.x + 12}
                      y={zone.y - 12}
                      width={zone.title.length * 7.5 + 40}
                      height="24"
                      rx="6"
                      fill="#0f172a"
                      stroke="#334155"
                      strokeWidth="1"
                    />
                    <text
                      x={zone.x + 20}
                      y={zone.y + 4}
                      fontSize="11"
                      fontWeight="bold"
                      fill="#38bdf8"
                      className="font-mono uppercase tracking-wider select-none"
                    >
                      {zone.title} ({zone.nodeCount})
                    </text>
                  </g>
                ))}

                {/* Edge Dependency Links */}
                {graphData?.edges.map((edge, idx) => {
                  const sPos = nodePositions.get(edge.source);
                  const tPos = nodePositions.get(edge.target);
                  if (!sPos || !tPos) return null;

                  const isConnectedToSelected =
                    selectedNode &&
                    (edge.source === selectedNode.id || edge.target === selectedNode.id);

                  // Smooth curved bezier link
                  const midX = (sPos.x + tPos.x) / 2;
                  const midY = Math.min(sPos.y, tPos.y) - 20;

                  return (
                    <path
                      key={idx}
                      d={`M ${sPos.x} ${sPos.y} Q ${midX} ${midY} ${tPos.x} ${tPos.y}`}
                      fill="none"
                      stroke={isConnectedToSelected ? '#38bdf8' : '#334155'}
                      strokeWidth={isConnectedToSelected ? 2.5 : 1.2}
                      markerEnd={isConnectedToSelected ? 'url(#arrowhead-active)' : 'url(#arrowhead-default)'}
                      opacity={isConnectedToSelected ? 1 : 0.45}
                      style={{ transition: 'stroke 0.2s ease, stroke-width 0.2s ease' }}
                    />
                  );
                })}

                {/* Nodes (Clean, Non-Overlapping Structured Cards) */}
                {filteredNodes.map((node) => {
                  const pos = nodePositions.get(node.id);
                  if (!pos) return null;

                  const isSelected = selectedNode?.id === node.id;
                  const isNeighbor = connectedNodeIds.has(node.id);
                  const colorConfig = LANGUAGE_CONFIG[node.language.toLowerCase()] || LANGUAGE_CONFIG.text;

                  const cardW = 140;
                  const cardH = 36;

                  return (
                    <g
                      key={node.id}
                      className="interactive-node cursor-pointer"
                      transform={`translate(${pos.x}, ${pos.y})`}
                      onClick={() => setSelectedNode(node)}
                    >
                      {/* Card Body */}
                      <rect
                        x={-cardW / 2}
                        y={-cardH / 2}
                        width={cardW}
                        height={cardH}
                        rx="8"
                        fill={isSelected ? '#0f172a' : isNeighbor ? '#090d16' : '#090e1a'}
                        stroke={isSelected ? '#38bdf8' : isNeighbor ? '#60a5fa' : colorConfig.border}
                        strokeWidth={isSelected ? 2.5 : 1.2}
                        style={{
                          filter: isSelected
                            ? 'drop-shadow(0 0 12px rgba(56, 189, 248, 0.7))'
                            : isNeighbor
                            ? 'drop-shadow(0 0 8px rgba(96, 165, 250, 0.4))'
                            : undefined,
                          transition: 'all 0.15s ease',
                        }}
                      />

                      {/* Language Dot Indicator */}
                      <circle
                        cx={-cardW / 2 + 13}
                        cy="0"
                        r="4"
                        fill={colorConfig.dot}
                        stroke="#0f172a"
                        strokeWidth="1.5"
                      />

                      {/* File Label Text */}
                      <text
                        x={-cardW / 2 + 23}
                        y="4"
                        fontSize="10"
                        fontWeight={isSelected ? 'bold' : '600'}
                        fill={isSelected ? '#ffffff' : '#e2e8f0'}
                        className="font-mono select-none"
                      >
                        {node.label.length > 13 ? `${node.label.slice(0, 12)}…` : node.label}
                      </text>

                      {/* In / Out coupling count badge */}
                      <g transform={`translate(${cardW / 2 - 20}, 0)`}>
                        <rect
                          x="-9"
                          y="-6.5"
                          width="18"
                          height="13"
                          rx="3.5"
                          fill="#1e293b"
                          stroke="#334155"
                          strokeWidth="1"
                        />
                        <text
                          x="0"
                          y="3"
                          textAnchor="middle"
                          fontSize="8"
                          fontWeight="bold"
                          fill="#94a3b8"
                          className="font-mono select-none"
                        >
                          {node.inDegree + node.outDegree}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        ) : (
          /* Hierarchy Tree View Mode */
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#060a14]">
            {Object.entries(groupedHierarchy).map(([folder, folderNodes]) => (
              <div key={folder} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                  <div className="flex items-center gap-2">
                    <FolderTree className="w-4 h-4 text-blue-400" />
                    <span className="font-mono text-xs font-bold text-slate-100">
                      {folder === 'root' ? 'Project Root Files' : `/${folder}`}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {folderNodes.length} component(s)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {folderNodes.map((node) => {
                    const isSelected = selectedNode?.id === node.id;
                    const colorConfig = LANGUAGE_CONFIG[node.language.toLowerCase()] || LANGUAGE_CONFIG.text;

                    return (
                      <div
                        key={node.id}
                        onClick={() => setSelectedNode(node)}
                        className={`cursor-pointer p-3.5 rounded-xl border transition-all duration-150 flex flex-col justify-between ${
                          isSelected
                            ? 'bg-blue-600/20 border-blue-500 shadow-glow-sm ring-1 ring-blue-500/40'
                            : 'bg-slate-950/80 hover:bg-slate-900 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded font-mono"
                            style={{ backgroundColor: colorConfig.bg, color: colorConfig.text, border: `1px solid ${colorConfig.border}` }}
                          >
                            .{node.language}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-400 font-mono">
                            {node.lines} lines
                          </span>
                        </div>

                        <span className="font-mono text-xs font-bold text-slate-100 truncate mb-3">
                          {node.label}
                        </span>

                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800/60 font-mono">
                          <span className="text-blue-400 font-semibold">In: {node.inDegree}</span>
                          <span className="text-purple-400 font-semibold">Out: {node.outDegree}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Component Details Inspector Drawer */}
      <div className="w-full lg:w-96 bg-slate-900/95 backdrop-blur-md border-t lg:border-t-0 border-slate-800 p-5 flex flex-col space-y-4 overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <FileCode className="w-4 h-4 text-blue-400" />
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Component Details
            </h4>
          </div>
          {selectedNode && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
              Active Selection
            </span>
          )}
        </div>

        {selectedNode ? (
          <div className="space-y-4">
            <div>
              <span className="text-[11px] text-slate-400 uppercase font-semibold block">Full File Path</span>
              <p className="font-mono text-xs text-slate-100 font-bold mt-1 break-all bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-blue-300 shadow-inner">
                {selectedNode.path}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Lines of Code</span>
                <span className="text-sm font-bold text-slate-100 mt-0.5 block font-mono">{selectedNode.lines}</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Language</span>
                <span className="text-sm font-bold text-amber-400 mt-0.5 block capitalize font-mono">.{selectedNode.language}</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Incoming (Dependents)</span>
                <span className="text-sm font-bold text-blue-400 mt-0.5 block font-mono">{selectedNode.inDegree}</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Outgoing (Imports)</span>
                <span className="text-sm font-bold text-purple-400 mt-0.5 block font-mono">{selectedNode.outDegree}</span>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="space-y-2 pt-2">
              <button
                onClick={() => onSelectNode(selectedNode.path)}
                className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 transition-all"
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>Open in Code Viewer</span>
              </button>

              <button
                onClick={() => onAnalyzeImpact(selectedNode.path)}
                className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 border border-slate-700 transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                <span>Analyze Change Impact</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-xs text-slate-400">
            Click any node on the graph to view its couplings and dependencies.
          </div>
        )}
      </div>
    </div>
  );
};
