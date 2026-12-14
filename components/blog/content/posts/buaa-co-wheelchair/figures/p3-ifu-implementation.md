```tikz IFU 模块数据通路实现图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  const/.style={font=\footnotesize\ttfamily, anchor=east},
  lbl/.style={font=\small\sffamily}
]

% Left input ports
\node[port, anchor=east] (in_we) at (0, 3.4) {pc\_we};
\node[port, anchor=east] (in_wd) at (0, 0.5) {pc\_wd[31:0]};

% Constant 4 (for PC + 4)
\node[const] (c4) at (1.35, 1.8) {0x4};
\draw[wire] (c4.east) -- (2.0, 1.8);

% Constant 0x3000 (for pc_wd - 0x3000)
\node[const] (c3000_sub) at (1.35, 0.1) {0x3000};
\draw[wire] (c3000_sub.east) -- (2.0, 0.1);

% Top-left Adder (+)
\draw[block] (2.0, 1.55) rectangle (2.9, 2.45);
\node[lbl] at (2.45, 2.0) {\large $+$};

% Bottom-left Subtractor (-)
\draw[block] (2.0, -0.15) rectangle (2.9, 0.75);
\node[lbl] at (2.45, 0.3) {\large $-$};

% Wire from pc_wd to Subtractor
\draw[bus] (in_wd.east) -- (2.0, 0.5);

% 2-to-1 MUX (trapezoid)
\draw[block] (3.8, 0.0) -- (3.8, 2.3) -- (4.55, 1.85) -- (4.55, 0.45) -- cycle;
\node[font=\scriptsize\sffamily] at (3.98, 2.0) {0};
\node[font=\scriptsize\sffamily] at (3.98, 0.3) {1};
\node[font=\scriptsize\sffamily] at (4.22, 1.15) {MUX};

% Wires into MUX
\draw[bus] (2.9, 2.0) -- (3.8, 2.0);
\draw[bus] (2.9, 0.3) -- (3.8, 0.3);

% Wire from MUX to PC
\draw[bus] (4.55, 1.15) -- (5.45, 1.15);

% PC Register
\draw[block] (5.45, 0.45) rectangle (6.35, 1.85);
\node[lbl] at (5.9, 1.22) {\textbf{PC}};
% Clock triangle
\draw[line width=0.6pt] (5.78, 0.45) -- (5.9, 0.63) -- (6.02, 0.45);

% PC output trunk & junction
\coordinate (pc_out) at (7.1, 1.15);
\draw[line width=0.9pt] (6.35, 1.15) -- (pc_out);
\fill (pc_out) circle (1.6pt);

% Feedback wire to PC + 4 and PC + 0x3000
\coordinate (pc_top) at (7.1, 2.85);
\draw[line width=0.9pt] (pc_out) -- (pc_top);
\fill (pc_top) circle (1.6pt);

% Feedback left to PC + 4
\draw[bus] (pc_top) -- (1.45, 2.85) -- (1.45, 2.2) -- (2.0, 2.2);

% Wire from pc_we to MUX select (with white halo over crossing)
\draw[line width=2.6pt, white] (4.175, 3.05) -- (4.175, 2.65);
\draw[wire] (in_we.east) -- (4.175, 3.4) -- (4.175, 2.075);

% Top-right Adder (+ 0x3000)
\draw[block] (8.85, 2.2) rectangle (9.75, 3.1);
\node[lbl] at (9.3, 2.65) {\large $+$};
\draw[bus] (pc_top) -- (8.85, 2.85);
\node[const] (c3000_add) at (8.45, 2.45) {0x3000};
\draw[wire] (c3000_add.east) -- (8.85, 2.45);

% Output pc_data[31:0]
\node[port, anchor=west] (out_pc) at (11.1, 2.65) {pc\_data[31:0]};
\draw[bus] (9.75, 2.65) -- (out_pc.west);

% Branch down to ROM
\draw[bus] (pc_out) -- (7.1, -0.35) -- (8.85, -0.35);
% Bit-slice [13:2]
\draw[line width=0.7pt] (7.85, -0.48) -- (8.05, -0.22);
\node[font=\scriptsize\ttfamily] at (7.95, -0.02) {[13:2]};

% ROM (Instruction Memory)
\draw[block] (8.85, -1.0) rectangle (10.35, 0.3);
\node[lbl] at (9.6, -0.35) {\textbf{ROM}};
\node[font=\scriptsize\ttfamily] at (9.01, -0.35) {A};
\node[font=\scriptsize\ttfamily] at (10.19, -0.35) {D};

% Output instr[31:0]
\node[port, anchor=west] (out_instr) at (11.1, -0.35) {instr[31:0]};
\draw[bus] (10.35, -0.35) -- (out_instr.west);

\end{tikzpicture}
```
