```tikz BEQ 指令控制逻辑示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.1pt},
  gdrop/.style={draw=green!65!black, line width=0.8pt, ->}
]

% Activation: opcode == 04
\node[port, anchor=east] (in_op) at (0, 2.3) {opcode};
\draw[block] (0.55, 2.08) rectangle (1.55, 2.52);
\node[font=\footnotesize\ttfamily] at (1.05, 2.3) {== 04};
\draw[wire] (in_op.east) -- (0.55, 2.3);

% Green box
\draw[gwire] (0.0, -2.5) rectangle (10.2, 1.4);
\draw[gwire] (1.55, 2.3) -- (2.2, 2.3) -- (2.2, 1.4);
\fill[green!65!black] (2.2, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.2, 1.55) {BEQ: pc <- pc + 4 + SignExt(imm << 2)};

% Row 0: pc_data + 4 + SignExt(imm << 2) -> pc_wd
\node[port, anchor=east] (r0_imm) at (1.1, 0.85) {imm};
\draw[block] (1.5, 0.65) rectangle (2.35, 1.05);
\node[font=\scriptsize\ttfamily] at (1.925, 0.85) {<< 2};
\draw[bus] (r0_imm.east) -- (1.5, 0.85);

\draw[block] (2.65, 0.63) rectangle (3.75, 1.07);
\node[font=\scriptsize\sffamily] at (3.2, 0.85) {SignExt};
\draw[bus] (2.35, 0.85) -- (2.65, 0.85);

\node[port, anchor=east] (r0_pc) at (1.8, 0.15) {pc\_data};
\draw[block] (2.2, -0.05) rectangle (2.9, 0.35);
\node[font=\small] at (2.55, 0.15) {$+$};
\draw[bus] (r0_pc.east) -- (2.2, 0.15);
\node[font=\scriptsize\ttfamily, anchor=east] (r0_c4) at (1.8, -0.22) {0x4};
\draw[wire] (r0_c4.east) -- (2.0, -0.22) -- (2.0, 0.05) -- (2.2, 0.05);

\draw[block] (4.2, 0.35) rectangle (4.9, 0.85);
\node[font=\small] at (4.55, 0.6) {$+$};
\draw[bus] (3.75, 0.85) -- (3.95, 0.85) -- (3.95, 0.72) -- (4.2, 0.72);
\draw[bus] (2.9, 0.15) -- (3.95, 0.15) -- (3.95, 0.48) -- (4.2, 0.48);

% Green drop lines
\foreach \xb/\yb in {7.7/0.60, 7.25/-0.05, 6.80/-0.70, 6.35/-1.35, 5.90/-2.00} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \yb + 0.13);
}

% Row 0 buffer & out
\draw[block] (7.7, 0.60 - 0.22) -- (7.7, 0.60 + 0.22) -- (8.25, 0.60) -- cycle;
\draw[bus] (4.9, 0.60) -- (7.7, 0.60);
\node[port, anchor=west] at (8.75, 0.60) {pc\_wd};
\draw[bus] (8.25, 0.60) -- (8.75, 0.60);

% Rows 1..4
\foreach \y/\xb/\inlbl/\outlbl in {
  -0.05/7.25/{alu\_res[0]}/{pc\_we},
  -0.70/6.80/4/{alu\_op},
  -1.35/6.35/{rs\_data}/{alu\_A},
  -2.00/5.90/{rt\_data}/{alu\_B}
} {
  \node[port, anchor=east] at (5.3, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (5.3, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.75, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.75, \y);
}

\end{tikzpicture}
```
