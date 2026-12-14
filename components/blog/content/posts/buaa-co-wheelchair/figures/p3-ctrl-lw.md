```tikz LW 指令控制逻辑示意图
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

% Activation: opcode == 23
\node[port, anchor=east] (in_op) at (0, 2.3) {opcode};
\draw[block] (0.55, 2.08) rectangle (1.55, 2.52);
\node[font=\footnotesize\ttfamily] at (1.05, 2.3) {== 23};
\draw[wire] (in_op.east) -- (0.55, 2.3);

% Green box
\draw[gwire] (0.0, -3.65) rectangle (10.4, 1.4);
\draw[gwire] (1.55, 2.3) -- (2.2, 2.3) -- (2.2, 1.4);
\fill[green!65!black] (2.2, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {LW: rt <- M[rs + imm]};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50, 6.15/-1.15, 5.70/-1.80, 5.25/-2.45, 4.80/-3.10} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Rows 0..5
\foreach \y/\xb/\inlbl/\outlbl in {
  0.80/7.50/{mem\_data}/{reg\_wd},
  0.15/7.05/rt/{reg\_addr},
  -0.50/6.60/1/{reg\_we},
  -1.15/6.15/{alu\_res}/{mem\_addr},
  -1.80/5.70/0/{alu\_op},
  -2.45/5.25/{rs\_data}/{alu\_A}
} {
  \node[port, anchor=east] at (4.4, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.4, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

% Row 6: imm -> SignExt -> alu_B
\node[port, anchor=east] (r6_imm) at (2.4, -3.10) {imm};
\draw[block] (2.85, -3.32) rectangle (4.0, -2.88);
\node[font=\scriptsize\sffamily] at (3.425, -3.10) {SignExt};
\draw[bus] (r6_imm.east) -- (2.85, -3.10);
\draw[block] (4.80, -3.32) -- (4.80, -2.88) -- (5.35, -3.10) -- cycle;
\draw[bus] (4.0, -3.10) -- (4.80, -3.10);
\node[port, anchor=west] at (8.55, -3.10) {alu\_B};
\draw[bus] (5.35, -3.10) -- (8.55, -3.10);

\end{tikzpicture}
```
