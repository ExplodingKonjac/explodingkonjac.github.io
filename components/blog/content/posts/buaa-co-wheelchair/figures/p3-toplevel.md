```tikz MIPS 单周期 CPU 顶层模块连接示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.8pt, ->},
  block/.style={draw=black, fill=white, line width=0.9pt},
  port/.style={font=\tiny\ttfamily},
  mod/.style={font=\small\sffamily\bfseries}
]

% ==========================================
% Modules
% ==========================================
% IFU
\draw[block] (1.2, 2.9) rectangle (3.2, 4.6);
\node[mod] at (2.2, 3.85) {IFU};
\draw[line width=0.6pt] (2.08, 2.9) -- (2.2, 3.06) -- (2.32, 2.9);
\node[port, anchor=west] at (1.25, 4.1) {pc\_we};
\node[port, anchor=west] at (1.25, 3.5) {pc\_wd};
\node[port, anchor=east] at (3.15, 4.3) {pc\_data};
\node[port, anchor=east] at (3.15, 3.6) {instr};

% DEC
\draw[block] (4.1, 1.65) rectangle (6.0, 4.2);
\node[mod] at (4.85, 2.75) {DEC};
\node[port, anchor=west] at (4.15, 3.6) {instr};
\foreach \y/\name in {
  4.0/opcode, 3.7/rs, 3.4/rt, 3.1/rd, 2.8/shamt, 2.5/funct, 2.2/imm, 1.9/jmm
} {
  \node[port, anchor=east] at (5.95, \y) {\name};
}

% GRF
\draw[block] (7.4, -0.5) rectangle (9.65, 1.65);
\node[mod] at (8.7, 0.35) {GRF};
\draw[line width=0.6pt] (8.4, -0.5) -- (8.525, -0.34) -- (8.65, -0.5);
\node[port, anchor=west] at (7.45, 1.35) {rs};
\node[port, anchor=west] at (7.45, 1.05) {rt};
\node[port, anchor=west] at (7.45, 0.55) {reg\_we};
\node[port, anchor=west] at (7.45, 0.25) {reg\_addr};
\node[port, anchor=west] at (7.45, -0.05) {reg\_wd};
\node[port, anchor=east] at (9.6, 1.25) {rs\_data};
\node[port, anchor=east] at (9.6, 0.85) {rt\_data};

% DM
\draw[block] (1.2, -1.7) rectangle (3.75, -0.1);
\node[mod] at (2.55, -0.5) {DM};
\draw[line width=0.6pt] (2.35, -1.7) -- (2.475, -1.54) -- (2.6, -1.7);
\node[port, anchor=west] at (1.25, -0.4) {mem\_we};
\node[port, anchor=west] at (1.25, -0.85) {mem\_addr};
\node[port, anchor=west] at (1.25, -1.3) {mem\_wd};
\node[port, anchor=east] at (3.7, -0.95) {mem\_data};

% CTRL
\draw[block] (10.7, 0.4) rectangle (13.9, 4.55);
\node[mod] at (12.3, 2.5) {CTRL};
% CTRL Left Inputs
\foreach \y/\name in {
  4.3/pc\_data, 4.0/opcode, 3.7/rs, 3.4/rt, 3.1/rd, 2.8/shamt, 2.5/funct, 2.2/imm, 1.9/jmm,
  1.55/rs\_data, 1.25/rt\_data, 0.95/mem\_data, 0.65/alu\_res
} {
  \node[port, anchor=west] at (10.75, \y) {\name};
}
% CTRL Right Outputs
\foreach \y/\name in {
  4.35/pc\_we, 4.05/pc\_wd,
  3.55/mem\_we, 3.25/mem\_addr, 2.95/mem\_wd,
  2.45/reg\_we, 2.15/reg\_addr, 1.85/reg\_wd,
  1.35/alu\_op, 1.05/alu\_A, 0.75/alu\_B
} {
  \node[port, anchor=east] at (13.85, \y) {\name};
}

% ALU
\draw[block] (11.2, -1.35) rectangle (13.6, -0.05);
\node[mod] at (12.4, -0.35) {ALU};
\node[port, anchor=west] at (11.25, -0.35) {alu\_op};
\node[port, anchor=west] at (11.25, -0.70) {alu\_A};
\node[port, anchor=west] at (11.25, -1.05) {alu\_B};
\node[port, anchor=east] at (13.55, -0.70) {alu\_res};

% ==========================================
% Connections
% ==========================================
% IFU -> DEC (instr)
\draw[bus] (3.2, 3.6) -- (4.1, 3.6);

% IFU -> CTRL (pc_data)
\draw[bus] (3.2, 4.3) -- (10.7, 4.3);

% DEC -> CTRL (8 fields)
\foreach \y in {4.0, 3.7, 3.4, 3.1, 2.8, 2.5, 2.2, 1.9} {
  \draw[bus] (6.0, \y) -- (10.7, \y);
}

% DEC -> GRF (rs, rt taps)
\fill (6.75, 3.7) circle (1.5pt);
\draw[bus] (6.75, 3.7) -- (6.75, 1.35) -- (7.4, 1.35);
\fill (6.45, 3.4) circle (1.5pt);
\draw[bus] (6.45, 3.4) -- (6.45, 1.05) -- (7.4, 1.05);

% GRF -> CTRL (rs_data, rt_data)
\draw[bus] (9.65, 1.25) -- (10.05, 1.25) -- (10.05, 1.55) -- (10.7, 1.55);
\draw[bus] (9.65, 0.85) -- (10.22, 0.85) -- (10.22, 1.25) -- (10.7, 1.25);

% DM -> CTRL (mem_data)
\draw[bus] (3.75, -0.95) -- (10.4, -0.95) -- (10.4, 0.95) -- (10.7, 0.95);

% ALU -> CTRL (alu_res)
\draw[bus] (13.6, -0.70) -- (13.85, -0.70) -- (13.85, 0.20) -- (10.55, 0.20) -- (10.55, 0.65) -- (10.7, 0.65);

% CTRL -> ALU (alu_op, alu_A, alu_B)
\draw[bus] (13.9, 1.35) -- (14.2, 1.35) -- (14.2, -1.65) -- (10.95, -1.65) -- (10.95, -0.35) -- (11.2, -0.35);
\draw[bus] (13.9, 1.05) -- (14.45, 1.05) -- (14.45, -1.90) -- (10.70, -1.90) -- (10.70, -0.70) -- (11.2, -0.70);
\draw[bus] (13.9, 0.75) -- (14.70, 0.75) -- (14.70, -2.15) -- (10.45, -2.15) -- (10.45, -1.05) -- (11.2, -1.05);

% CTRL -> GRF (reg_we, reg_addr, reg_wd)
\draw[bus] (13.9, 2.45) -- (14.95, 2.45) -- (14.95, -2.40) -- (6.95, -2.40) -- (6.95, 0.55) -- (7.4, 0.55);
\draw[bus] (13.9, 2.15) -- (15.20, 2.15) -- (15.20, -2.65) -- (6.70, -2.65) -- (6.70, 0.25) -- (7.4, 0.25);
\draw[bus] (13.9, 1.85) -- (15.45, 1.85) -- (15.45, -2.90) -- (6.45, -2.90) -- (6.45, -0.05) -- (7.4, -0.05);

% CTRL -> IFU (pc_we, pc_wd)
\draw[bus] (13.9, 4.35) -- (14.2, 4.35) -- (14.2, 4.95) -- (0.85, 4.95) -- (0.85, 4.1) -- (1.2, 4.1);
\draw[bus] (13.9, 4.05) -- (14.45, 4.05) -- (14.45, 5.20) -- (0.60, 5.20) -- (0.60, 3.5) -- (1.2, 3.5);

% CTRL -> DM (mem_we, mem_addr, mem_wd)
\draw[bus] (13.9, 3.55) -- (14.70, 3.55) -- (14.70, 5.45) -- (0.35, 5.45) -- (0.35, -0.4) -- (1.2, -0.4);
\draw[bus] (13.9, 3.25) -- (14.95, 3.25) -- (14.95, 5.70) -- (0.10, 5.70) -- (0.10, -0.85) -- (1.2, -0.85);
\draw[bus] (13.9, 2.95) -- (15.20, 2.95) -- (15.20, 5.95) -- (-0.15, 5.95) -- (-0.15, -1.3) -- (1.2, -1.3);

\end{tikzpicture}
```
