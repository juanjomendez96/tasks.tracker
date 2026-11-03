# Diagram patterns

Recipes for the diagram kinds that come up in documentation. Each one starts from the base header in the style
file (shown here with the default palette; use the project's own values if its style file differs). Copy the
closest recipe and change the content, not the structure.

| You want to show | Pattern | `rankdir` |
|---|---|---|
| Steps, a pipeline, a request path | [Flow](#flow) | `LR` |
| Services, layers, deployments, trust zones | [Architecture](#architecture) | `TB` |
| Lifecycle of one entity (order, job, ticket) | [State machine](#state-machine) | `LR` |
| Tables or types and how they relate | [Data model](#data-model) | `LR` |
| Who calls whom, in what order | [Numbered interaction](#numbered-interaction) | `LR` |
| Modules, packages, build or task dependencies | [Dependency graph](#dependency-graph) | `BT` or `LR` |

## Flow

Main path on one straight line; the decision is a diamond; the failure path is dashed and red so the happy path
stands out.

```dot
digraph flow {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  upload   [label="Upload"];
  validate [label="Valid?" shape=diamond style=filled];
  process  [label="Process" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
  publish  [label="Publish" color="#16A34A" fillcolor="#DCFCE7"];
  reject   [label="Reject" color="#DC2626" fillcolor="#FEE2E2"];

  upload -> validate -> process -> publish;
  validate -> reject [label="no" style=dashed color="#DC2626" fontcolor="#DC2626"];
}
```

## Architecture

Clusters are boundaries (an edge network, a VPC, a team). Datastores are cylinders, external systems are dashed.
Keep each tier on its own rank so the picture reads top to bottom.

```dot
digraph architecture {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=TB compound=true];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  client [label="Web / mobile" shape=oval];

  subgraph cluster_platform {
    label="Platform (VPC)"; labeljust=l; fontcolor="#475569";
    style="rounded,filled"; fillcolor="#EEF2F7"; color="#CBD5E1";

    gateway [label="API gateway" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
    { rank=same; users [label="Users"]; orders [label="Orders"]; billing [label="Billing"]; }
    { rank=same; db [label="Postgres" shape=cylinder]; cache [label="Redis" shape=cylinder]; }
  }

  psp [label="Payment provider" style="rounded,dashed" fillcolor="#FFFFFF"];

  client -> gateway [label="HTTPS"];
  gateway -> users;
  gateway -> orders;
  gateway -> billing;
  users -> db;
  orders -> db;
  orders -> cache;
  billing -> psp [label="charge"];
}
```

## State machine

Small filled circle for the start, double circle for terminal states. Terminal states share a rank at the end, and `weight` keeps the happy path straight.
Colour states by meaning (success, warning, danger), not by decoration.

```dot
digraph order_states {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  start [label="" shape=circle width=0.15 style=filled fillcolor="#1F2937" color="#1F2937"];
  pending [label="Pending" color="#D97706" fillcolor="#FEF3C7"];
  paid    [label="Paid"];
  shipped [label="Shipped"];
  { rank=same;
    delivered [label="Delivered" shape=doublecircle color="#16A34A" fillcolor="#DCFCE7" margin=0.05];
    cancelled [label="Cancelled" shape=doublecircle color="#DC2626" fillcolor="#FEE2E2" margin=0.05];
  }

  start -> pending;
  pending -> paid [label="pay" weight=4];
  paid -> shipped [label="ship" weight=4];
  shipped -> delivered [label="deliver" weight=4];
  pending -> cancelled [label="cancel" style=dashed];
  paid -> cancelled [label="refund" style=dashed];
}
```

## Data model

`shape=plain` plus an HTML-like table label gives one row per field. Use `port` names so edges connect field to
field, and put the key in bold.

```dot
digraph data_model {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.6 ranksep=0.9 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=plain fontcolor="#1F2937"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1 arrowhead=crow arrowtail=none dir=both];

  customer [label=<
    <table border="1" cellborder="0" cellspacing="0" cellpadding="6" color="#94A3B8" bgcolor="#F5F7FA">
      <tr><td bgcolor="#E0E7FF"><b>customer</b></td></tr>
      <tr><td align="left" port="id"><b>id</b> uuid</td></tr>
      <tr><td align="left">email text</td></tr>
    </table>>];

  order [label=<
    <table border="1" cellborder="0" cellspacing="0" cellpadding="6" color="#94A3B8" bgcolor="#F5F7FA">
      <tr><td bgcolor="#E0E7FF"><b>order</b></td></tr>
      <tr><td align="left" port="id"><b>id</b> uuid</td></tr>
      <tr><td align="left" port="customer">customer_id uuid</td></tr>
      <tr><td align="left">status text</td></tr>
    </table>>];

  customer:id -> order:customer [label="1..*"];
}
```

## Numbered interaction

Graphviz has no sequence diagrams. For "who calls whom, in what order", number the edge labels and keep the
participants on one rank. Up to about 8 steps; beyond that, describe the sequence in a numbered list instead.

```dot
digraph login {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.8 ranksep=1.0 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  browser [label="Browser" shape=oval];
  app     [label="App" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
  idp     [label="Identity provider" style="rounded,dashed" fillcolor="#FFFFFF"];

  browser -> app [label="1. GET /login"];
  app -> browser [label="2. redirect"];
  browser -> idp [label="3. sign in"];
  idp -> app [label="4. code"];
  app -> idp [label="5. token exchange" style=dashed];
}
```

## Dependency graph

Arrows point from the dependent to the dependency. `rankdir=BT` puts foundations at the bottom. Highlight the
module the text is about; leave the rest neutral.

```dot
digraph deps {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=BT];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  cli  [label="cli"];
  api  [label="api"];
  core [label="core" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
  db   [label="db"];
  util [label="util"];

  cli -> core;
  api -> core;
  core -> db;
  core -> util;
  db -> util;
}
```

## Fixing a layout that looks wrong

| Symptom | Fix |
|---|---|
| Edges cross a lot | Reorder node declarations; group peers with `{rank=same; ...}`; try the other `rankdir` |
| One edge drags a node out of place | Add `constraint=false` to that edge |
| Diagram is very wide | Switch `LR` to `TB`, or split it in two |
| Labels overlap edges | Shorten them; use `xlabel` for edge notes; raise `nodesep` / `ranksep` |
| Cluster label collides with nodes | `labeljust=l` and `margin=16` on the cluster |
| Orthogonal edges lose their labels | Do not use `splines=ortho` with edge labels; keep the default splines |
