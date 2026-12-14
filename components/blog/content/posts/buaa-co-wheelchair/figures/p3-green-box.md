```tikz CTRL 模块绿框写法示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.2pt}
]

% Left comparators: opcode == 00, funct == 00
\node[port, anchor=east] (in_op) at (0, 2.7) {opcode};
\draw[block] (0.55, 2.48) rectangle (1.55, 2.92);
\node[font=\footnotesize\ttfamily] at (1.05, 2.7) {== 00};
\draw[wire] (in_op.east) -- (0.55, 2.7);

\node[port, anchor=east] (in_fn) at (0, 2.0) {funct};
\draw[block] (0.55, 1.78) rectangle (1.55, 2.22);
\node[font=\footnotesize\ttfamily] at (1.05, 2.0) {== 00};
\draw[wire] (in_fn.east) -- (0.55, 2.0);

% AND gate
\draw[block] (2.3, 1.95) -- (2.7, 1.95) arc (-90:90:0.4) -- (2.3, 2.75) -- cycle;
\draw[wire] (1.55, 2.7) -- (1.9, 2.7) -- (1.9, 2.52) -- (2.3, 2.52);
\draw[wire] (1.55, 2.0) -- (1.9, 2.0) -- (1.9, 2.18) -- (2.3, 2.18);

% Green box wire loop
\draw[gwire] (0.0, -1.4) rectangle (9.2, 1.4);

% AND output -> green box
\draw[gwire] (3.1, 2.35) -- (3.65, 2.35) -- (3.65, 1.4);
\fill[green!65!black] (3.65, 1.4) circle (1.8pt);

% Template label
\node[font=\small\ttfamily, anchor=south east] at (9.2, 1.6) {NOP: TEMPLATE};

\end{tikzpicture}
```
