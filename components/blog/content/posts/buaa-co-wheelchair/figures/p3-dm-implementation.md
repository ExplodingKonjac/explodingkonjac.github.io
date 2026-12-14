```tikz DM 模块数据通路实现图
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

% Left input ports
\node[port, anchor=east] (in_we) at (0, 2.2) {mem\_we};
\node[port, anchor=east] (in_addr) at (0, 1.2) {mem\_addr[31:0]};
\node[port, anchor=east] (in_wd) at (0, 0.4) {mem\_wd[31:0]};

% RAM block
\draw[block] (2.8, -0.1) rectangle (5.2, 1.65);
\node[lbl] at (4.0, 0.82) {\textbf{RAM}};

% Port labels inside RAM
\node[font=\scriptsize\ttfamily] at (4.0, 1.48) {WE};
\node[font=\scriptsize\ttfamily] at (2.98, 1.2) {A};
\node[font=\scriptsize\ttfamily] at (3.12, 0.4) {Din};
\node[font=\scriptsize\ttfamily] at (4.86, 0.8) {Dout};

% Clock triangle at bottom
\draw[line width=0.6pt] (3.88, -0.1) -- (4.0, 0.08) -- (4.12, -0.1);

% Wires from inputs to RAM
\draw[wire] (in_we.east) -- (4.0, 2.2) -- (4.0, 1.65);
\draw[bus] (in_addr.east) -- (2.8, 1.2);
\draw[bus] (in_wd.east) -- (2.8, 0.4);

% Bit-slice [25:2] on mem_addr
\draw[line width=0.7pt] (1.3, 1.07) -- (1.5, 1.33);
\node[font=\scriptsize\ttfamily] at (1.4, 1.53) {[25:2]};

% Output port
\node[port, anchor=west] (out_data) at (6.2, 0.8) {mem\_data[31:0]};
\draw[bus] (5.2, 0.8) -- (out_data.west);

\end{tikzpicture}
```
