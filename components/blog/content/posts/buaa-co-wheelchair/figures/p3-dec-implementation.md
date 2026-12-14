```tikz DEC 模块分线示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  bus/.style={draw=black, line width=0.9pt, ->},
  port/.style={font=\small\ttfamily},
  slice/.style={font=\scriptsize\ttfamily}
]

% Input port
\node[port, anchor=east] (in_instr) at (0, 0.175) {instr[31:0]};
\draw[line width=1.1pt] (in_instr.east) -- (1.4, 0.175);

% Vertical splitter trunk
\draw[line width=1.4pt] (1.4, -2.1) -- (1.4, 2.45);

% Output taps with bit-slice notation
\foreach \y/\bits/\name in {
  2.45/{[31:26]}/opcode[5:0],
  1.80/{[25:21]}/rs[4:0],
  1.15/{[20:16]}/rt[4:0],
  0.50/{[15:11]}/rd[4:0],
  -0.15/{[10:6]}/shamt[4:0],
  -0.80/{[5:0]}/funct[5:0],
  -1.45/{[15:0]}/imm[15:0],
  -2.10/{[25:0]}/jmm[25:0]
} {
  \draw[bus] (1.4, \y) -- (3.3, \y);
  \draw[line width=0.7pt] (2.25, \y - 0.11) -- (2.45, \y + 0.11);
  \node[slice] at (2.35, \y + 0.25) {\bits};
  \node[port, anchor=west] at (3.4, \y) {\name};
}

\end{tikzpicture}
```
