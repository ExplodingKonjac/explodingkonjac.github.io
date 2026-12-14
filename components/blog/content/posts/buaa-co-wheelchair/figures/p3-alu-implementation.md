```tikz ALU 模块三态总线实现示意图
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

% Four ALU slices: (y_center, op_val, op_sym, in1, in2, desc)
\foreach \yc/\k/\sym/\ina/\inb/\desc in {
  3.6/0/{$+$}/alu\_A/alu\_B/{ADD: A + B},
  1.4/1/{$-$}/alu\_A/alu\_B/{SUB: A - B},
  -0.8/2/{$|$}/alu\_A/alu\_B/{OR: A | B},
  -3.0/3/{$\ll$}/alu\_B/16/{LUI: B << 16}
} {
  % Comparator (alu_op == k)
  \node[port, anchor=east] at (0.2, \yc + 0.55) {alu\_op};
  \draw[block] (0.9, \yc + 0.33) rectangle (1.9, \yc + 0.77);
  \node[font=\footnotesize\ttfamily] at (1.4, \yc + 0.55) {== \k};
  \draw[wire] (0.2, \yc + 0.55) -- (0.9, \yc + 0.55);

  % Operation unit
  \node[port, anchor=east] at (0.2, \yc + 0.02) {\ina};
  \node[port, anchor=east] at (0.2, \yc - 0.38) {\inb};
  \draw[block] (0.9, \yc - 0.55) rectangle (1.9, \yc + 0.18);
  \node[lbl] at (1.4, \yc - 0.185) {\sym};
  \draw[bus] (0.2, \yc + 0.02) -- (0.9, \yc + 0.02);
  \draw[bus] (0.2, \yc - 0.38) -- (0.9, \yc - 0.38);

  % Controlled buffer
  \draw[block] (2.8, \yc - 0.52) -- (2.8, \yc + 0.15) -- (3.55, \yc - 0.185) -- cycle;
  \draw[bus] (1.9, \yc - 0.185) -- (2.8, \yc - 0.185);
  \draw[wire] (1.9, \yc + 0.55) -- (3.15, \yc + 0.55) -- (3.15, \yc - 0.01);

  % Connect to shared alu_res bus at x = 4.4
  \draw[bus] (3.55, \yc - 0.185) -- (4.4, \yc - 0.185);
  \fill (4.4, \yc - 0.185) circle (1.6pt);

  % Slice description
  \node[font=\scriptsize\ttfamily, anchor=south west] at (2.05, \yc + 0.58) {\desc};
}

% Shared tri-state output bus (alu_res)
\draw[line width=1.1pt] (4.4, 3.415) -- (4.4, -3.185);
\fill (4.4, 0.2) circle (1.6pt);
\node[port, anchor=west] (out_data) at (5.4, 0.2) {alu\_res};
\draw[bus] (4.4, 0.2) -- (out_data.west);

% Pull-down resistor to 0
\draw[line width=0.8pt] (4.4, -3.185) -- (4.4, -3.55)
  -- (4.26, -3.62) -- (4.54, -3.74) -- (4.26, -3.86)
  -- (4.54, -3.98) -- (4.26, -4.10) -- (4.4, -4.17)
  -- (4.4, -4.45);
\node[font=\footnotesize\ttfamily, anchor=north] at (4.4, -4.45) {0};

\end{tikzpicture}
```
