```tikz GRF 模块数据通路实现图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  lbl/.style={font=\small\sffamily}
]

% === Left Inputs ===
\node[port, anchor=east] (in_addr) at (0, 1.55) {reg\_addr[4:0]};
\node[port, anchor=east] (in_we)   at (0, 2.55) {reg\_we};
\node[port, anchor=east] (in_wd)   at (0, -0.45) {reg\_wd[31:0]};

% === 5-to-32 Decoder ===
\draw[block] (1.0, 0.35) rectangle (2.3, 2.05);
\node[lbl, align=center] at (1.65, 1.2) {\textbf{5$\to$32}\\[-2pt]\scriptsize Decoder};
\node[font=\scriptsize\ttfamily] at (1.65, 1.9) {en};
\draw[wire] (in_we.east) -- (1.65, 2.55) -- (1.65, 2.05);
\draw[bus] (in_addr.east) -- (1.0, 1.55);

% === Register File (R0, R1, ..., R31) ===
% R0 (hardwired to 0)
\draw[block] (3.3, 2.1) rectangle (4.45, 2.7);
\node[font=\footnotesize\ttfamily] at (3.875, 2.4) {R0 = 0};

% R1
\draw[block] (3.3, 1.15) rectangle (4.45, 1.85);
\node[font=\small\ttfamily] at (3.95, 1.53) {R1};
\draw[line width=0.6pt] (3.75, 1.15) -- (3.875, 1.31) -- (4.0, 1.15);
\node[font=\tiny\ttfamily] at (3.46, 1.65) {en};
\node[font=\tiny\ttfamily] at (3.42, 1.35) {D};

% Vertical dots
\node at (3.875, 0.72) {$\vdots$};

% R31
\draw[block] (3.3, -0.3) rectangle (4.45, 0.4);
\node[font=\small\ttfamily] at (3.95, 0.08) {R31};
\draw[line width=0.6pt] (3.75, -0.3) -- (3.875, -0.14) -- (4.0, -0.3);
\node[font=\tiny\ttfamily] at (3.46, 0.2) {en};
\node[font=\tiny\ttfamily] at (3.42, -0.1) {D};

% Decoder outputs -> en of R1, R31
\draw[wire] (2.3, 1.65) -- (3.3, 1.65);
\node at (2.8, 0.95) {$\vdots$};
\draw[wire] (2.3, 0.7) -- (2.6, 0.7) -- (2.6, 0.2) -- (3.3, 0.2);

% reg_wd bus -> D of R1, R31 (with white halo over en crossing)
\draw[line width=0.9pt] (in_wd.east) -- (2.95, -0.45) -- (2.95, 0.05);
\draw[line width=2.4pt, white] (2.95, 0.08) -- (2.95, 0.32);
\draw[line width=0.9pt] (2.95, 0.05) -- (2.95, 1.35);
\draw[bus] (2.95, 1.35) -- (3.3, 1.35);
\draw[bus] (2.95, -0.1) -- (3.3, -0.1);
\fill (2.95, -0.1) circle (1.5pt);

% === Two 32-to-1 MUXes ===
% Top MUX (rs_data)
\draw[block] (6.3, 0.9) -- (6.3, 2.8) -- (7.35, 2.35) -- (7.35, 1.35) -- cycle;
\node[lbl, align=center] at (6.92, 1.85) {\scriptsize 32:1\\[-2pt]\scriptsize MUX};
\node[font=\tiny\ttfamily] at (6.44, 2.4) {0};
\node[font=\tiny\ttfamily] at (6.44, 1.95) {1};
\node[font=\tiny\ttfamily] at (6.44, 1.55) {$\vdots$};
\node[font=\tiny\ttfamily] at (6.46, 1.15) {31};

% Bottom MUX (rt_data)
\draw[block] (6.3, -1.3) -- (6.3, 0.6) -- (7.35, 0.15) -- (7.35, -0.85) -- cycle;
\node[lbl, align=center] at (6.92, -0.35) {\scriptsize 32:1\\[-2pt]\scriptsize MUX};
\node[font=\tiny\ttfamily] at (6.44, 0.2) {0};
\node[font=\tiny\ttfamily] at (6.44, -0.25) {1};
\node[font=\tiny\ttfamily] at (6.44, -0.65) {$\vdots$};
\node[font=\tiny\ttfamily] at (6.46, -1.05) {31};

% Register outputs -> both MUXes
% R0 (y=2.4)
\draw[bus] (4.45, 2.4) -- (6.3, 2.4);
\fill (4.95, 2.4) circle (1.5pt);
\draw[bus] (4.95, 2.4) -- (4.95, 0.2) -- (6.3, 0.2);

% R1 (y=1.5 -> top 1.95, bot -0.25)
\draw[line width=0.9pt] (4.45, 1.5) -- (5.3, 1.5);
\fill (5.3, 1.5) circle (1.5pt);
\draw[bus] (5.3, 1.5) -- (5.3, 1.95) -- (6.3, 1.95);
\draw[bus] (5.3, 1.5) -- (5.3, -0.25) -- (6.3, -0.25);

% R31 (y=0.05 -> top 1.15, bot -1.05)
\draw[line width=0.9pt] (4.45, 0.05) -- (5.65, 0.05);
\fill (5.65, 0.05) circle (1.5pt);
\draw[bus] (5.65, 0.05) -- (5.65, 1.15) -- (6.3, 1.15);
\draw[bus] (5.65, 0.05) -- (5.65, -1.05) -- (6.3, -1.05);

% MUX select inputs (rs[4:0], rt[4:0])
\node[port, anchor=south] (in_rs) at (6.825, 3.15) {rs[4:0]};
\draw[bus] (in_rs.south) -- (6.825, 2.575);

\node[port, anchor=north] (in_rt) at (6.825, -1.65) {rt[4:0]};
\draw[bus] (in_rt.north) -- (6.825, -1.075);

% === Right Outputs ===
\node[port, anchor=west] (out_rs) at (8.3, 1.85) {rs\_data[31:0]};
\node[port, anchor=west] (out_rt) at (8.3, -0.35) {rt\_data[31:0]};
\draw[bus] (7.35, 1.85) -- (out_rs.west);
\draw[bus] (7.35, -0.35) -- (out_rt.west);

\end{tikzpicture}
```
