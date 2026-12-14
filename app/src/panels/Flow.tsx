import { ResponsiveContainer, Sankey, Tooltip } from "recharts";

/** `parts` split a block by colour (the colours of the bands leaving it); `fill` is its own colour, a strip on the left. */
export interface FlowNode { name: string; fill: string; parts: [color: string, n: number][] }
export interface FlowLink { source: number; target: number; value: number; fill: string }

interface NodeProps { x: number; y: number; width: number; height: number; payload: FlowNode & { value: number } }
const FlowBlock = ({ x, y, width, height, payload }: NodeProps) => {
  const total = payload.parts.reduce((n, [, k]) => n + k, 0) || 1;
  let top = y;
  return (
    <g>
      <rect x={x} y={y} width={2.5} height={height} fill={payload.fill} />
      {payload.parts.map(([fill, k], i) => {
        const h = (k / total) * height, r = <rect key={i} x={x + 3} y={top} width={width - 3} height={h} fill={fill} />;
        top += h;
        return r;
      })}
      {height >= 11 && <text x={x + width + 3} y={y + height / 2 + 3.5} fontSize={10} fill="var(--foreground)">{payload.value}</text>}
    </g>
  );
};

interface LinkProps { sourceX: number; targetX: number; sourceY: number; targetY: number; sourceControlX: number; targetControlX: number;
  linkWidth: number; payload: { fill: string } }
const FlowBand = ({ sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload }: LinkProps) => (
  <path d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
    fill="none" stroke={payload.fill} strokeOpacity={0.55} strokeWidth={Math.max(1, linkWidth)} />
);

/** Flow chart of divisions between groups, column by column; nodes keep the order given. */
export function Flow({ nodes, links, height = 230 }: { nodes: FlowNode[]; links: FlowLink[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Sankey data={{ nodes, links }} sort={false} align="left" nodePadding={12} nodeWidth={9} iterations={0}
        margin={{ top: 4, right: 18, bottom: 4, left: 2 }} node={FlowBlock as never} link={FlowBand as never}>
        <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 4, fontSize: 11, color: "var(--foreground)" }}
          itemStyle={{ color: "var(--foreground)" }} />
      </Sankey>
    </ResponsiveContainer>
  );
}
