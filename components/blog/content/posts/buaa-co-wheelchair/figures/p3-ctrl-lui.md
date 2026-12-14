```tikz LUI 指令控制逻辑示意图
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

% Activation: opcode == 0f
\node[port, anchor=east] (in_op) at (0, 2.3) {opcode};
\draw[block] (0.55, 2.08) rectangle (1.55, 2.52);
\node[font=\footnotesize\ttfamily] at (1.05, 2.3) {== 0f};
\draw[wire] (in_op.east) -- (0.55, 2.3);

% Green box
\draw[gwire] (0.0, -1.1) rectangle (10.4, 1.4);
\draw[gwire] (1.55, 2.3) -- (2.2, 2.3) -- (2.2, 1.4);
\fill[green!65!black] (2.2, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {LUI: rt <- imm << 16};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Row 0: imm -> << 16 -> reg_wd
\node[port, anchor=east] (r0_imm) at (3.0, 0.80) {imm};
\draw[block] (3.45, 0.58) rectangle (4.45, 1.02);
\node[font=\scriptsize\ttfamily] at (3.95, 0.80) {<< 16};
\draw[bus] (r0_imm.east) -- (3.45, 0.80);
\draw[block] (7.50, 0.58) -- (7.50, 1.02) -- (8.05, 0.80) -- cycle;
\draw[bus] (4.45, 0.80) -- (7.50, 0.80);
\node[port, anchor=west] at (8.55, 0.80) {reg\_wd};
\draw[bus] (8.05, 0.80) -- (8.55, 0.80);

% Rows 1..2
\foreach \y/\xb/\inlbl/\outlbl in {
  0.15/7.05/rt/{reg\_addr},
  -0.50/6.60/1/{reg\_we}
} {
  \node[port, anchor=east] at (4.6, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.6, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

\end{tikzpicture}
```
