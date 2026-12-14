```tikz SUB 指令控制逻辑示意图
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

% Activation: opcode == 00 AND funct == 22
\node[port, anchor=east] (in_op) at (0, 2.7) {opcode};
\draw[block] (0.55, 2.48) rectangle (1.55, 2.92);
\node[font=\footnotesize\ttfamily] at (1.05, 2.7) {== 00};
\draw[wire] (in_op.east) -- (0.55, 2.7);

\node[port, anchor=east] (in_fn) at (0, 2.0) {funct};
\draw[block] (0.55, 1.78) rectangle (1.55, 2.22);
\node[font=\footnotesize\ttfamily] at (1.05, 2.0) {== 22};
\draw[wire] (in_fn.east) -- (0.55, 2.0);

\draw[block] (2.3, 1.95) -- (2.7, 1.95) arc (-90:90:0.4) -- (2.3, 2.75) -- cycle;
\draw[wire] (1.55, 2.7) -- (1.9, 2.7) -- (1.9, 2.52) -- (2.3, 2.52);
\draw[wire] (1.55, 2.0) -- (1.9, 2.0) -- (1.9, 2.18) -- (2.3, 2.18);

% Green box
\draw[gwire] (0.0, -3.0) rectangle (10.4, 1.4);
\draw[gwire] (3.1, 2.35) -- (3.65, 2.35) -- (3.65, 1.4);
\fill[green!65!black] (3.65, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {SUB: rd <- rs - rt};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50, 6.15/-1.15, 5.70/-1.80, 5.25/-2.45} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Buffer rows
\foreach \y/\xb/\inlbl/\outlbl in {
  0.80/7.50/{alu\_res}/{reg\_wd},
  0.15/7.05/rd/{reg\_addr},
  -0.50/6.60/1/{reg\_we},
  -1.15/6.15/1/{alu\_op},
  -1.80/5.70/{rs\_data}/{alu\_A},
  -2.45/5.25/{rt\_data}/{alu\_B}
} {
  \node[port, anchor=east] at (4.6, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.6, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

\end{tikzpicture}
```
