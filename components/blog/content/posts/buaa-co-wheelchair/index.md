---
title: ♿ 北航计组实验轮椅教程 ♿
description: 面向北航计算机组成原理实验的轮椅教程，以抽象封装与 DRY 为核心思想，从 P3 单周期到 P7 流水线与异常处理，手把手带你拿下计组实验理论值。
pubDate: 2026-12-08
tags: [co, computer-organization, logisim, verilog]
draft: false
---

## 前言

大二之秋，予始修计组于北航。越数月，时序通和，百指具兴，乃重构流水，革其旧制，寓编号记分之法于其间，因撰轮椅教程以记之。

予观夫计组胜状，在实验上机。拉电线，加指令，流水汤汤，横无际涯；阻塞转发，时序万千。此则计组实验之大观也，前人之述备矣。然则北通 jal，南极 eret，迁客骚人，多挂于此，览物之情，得无异乎？

若夫旧法造核，模块纷繁，飞线如麻，信号排空；真值隐曜，冒险潜形；加指不行，线倾路摧；机房冥冥，报错哀啼。用斯法也，则有退课弃选，忧挂畏重，满目红叉，感极而悲者矣。

至若轮椅既成，脉络澄明，四级合一，端口清宁；编号传流，译码归宗；计数自减，宏义青青。而或新指临门，数行即定，前递自通，异常澄净，绿灯互答，此乐何极！用斯法也，则有心旷神怡，挂科偕忘，准时下班，其喜洋洋者矣。

嗟夫！予尝求古仁人之心，或异二者之为。何哉？不以 AC 喜，不以 WA 悲；居顶层之高则忧其繁，处细节之微则忧其漏。是写亦忧，调亦忧。然则何时而乐耶？其必曰：“先众人之坑而填，后众人之过而乐”乎！噫！微斯人，吾谁与归？

## 基本思想

我对于计组实验的思想基本上可以归类为下面三点：抽象与封装、Don't Repeat Yourself、相信优化器。

### 抽象与封装

这个其实就是面向对象先导讲过的内容。设计 CPU 其实和面向对象关联很大。当你要设计一个模块的时候，你需要给这个模块的功能以一个简介的定义，也就是“抽象”；模块的内部实现和模块外部的代码独立，外部代码无需关心内部实现，内部实现修改也不需要影响外部代码，这就是“封装”；设计合理的输入输出端口，并规范其含义，这就是所谓的“接口”。

良好的封装应该是高内聚低耦合的，这在 CPU 中也同样适用。如果你封装出来的模块之间需要大量的信号相互交互，尤其是这些信号还和模块的具体实现有关，这个封装就是坏的。一个良好的封装可以让模块之间尽量解耦，相互根据最简单的“通用协议”进行交互。

### Don't Repeat Yourself

代码难以维护的一个很常见的原因就是 repetition。对于重复的代码逻辑，我们尽量需要将其抽离出一个变量、一个函数或者一个宏。通常而言：

- 如果这是一个不变的表达式，我们通常将其抽离成变量；
- 如果这是一个带有参数的表达式，我们通常将其抽离成宏；
- 如果这是一个带有参数的较为复杂的计算过程，我们通常将其抽离成函数。

这其实和写正常的程序没有什么区别——写 C 的那套设计思想放到 Verilog 里面大部分仍然是适用的。

### 相信优化器

有时候人类写代码总会有一种感觉，“我要这么写，因为这么写性能会更好”。

但实际上，这种感觉在现代编译器下是完全不必要的。大部分程序员能够想到的 trivial 优化，编译器一样能做到。Verilog 也类似。ISE 的综合器优化已经十分成熟，能够识别出各种代码模式，你手动的优化其实大多数时候甚至不如综合器自己优化的效果好。就算是功利地来讲，BUAA CO 实验只需要仿真，不需要上板，那么那些实际上板子才需要考虑的问题这里都可以抛掉。

所以，如果一个功能有两种写法，一种复杂但是看起来更优，一种看起来更劣但是简单，这种时候你应该无脑选择后者。

## P0～P2

基本功不讲。

## P3

好的，我们直接进入第一关：单周期 CPU。

首先，我们需要将 CPU 按照功能模块进行划分：

- 取指令模块（IFU）：包含一个 ROM 储存指令的机器码，内部维护了 PC 寄存器，可以输出 PC 的值以及当前的指令机器码；
- 数据储存器（DM）：包含一个 RAM，可以输入地址、写使能、写数据，输出读取的数据；
- 解码模块（DEC）：将指令的机器码进行拆分，拆出有含义的具体字段；
- 寄存器堆（GRF）：管理寄存器，可以输入读地址、写使能、写地址、写数据，输出读取的数据；
- 算术运算单元（ALU）：统一进行算术运算，输入运算类型、运算数，输出运算结果；
- 控制器（CTRL）：解读指令，输出一系列控制信号。

接下来一个个看一下每个模块的输入输出端口怎么设计。为了方便起见我们忽略 `clk`, `reset` 这些通用的端口。

### IFU

IFU 需要维护 $\mathrm{PC}$ 计数器并进行取指，还要支持跳转操作。除了跳转之外我们并没有其它需要改变 IFU 内部状态的操作，因此输入端口只有两个：

- `pc_we`：$\mathrm{PC}$ 的写入使能信号；
- `pc_wd[31:0]`：$\mathrm{PC}$ 的写入数据，当 `pc_we` 为高电平时，覆盖 $\mathrm{PC}$ 的值，否则 $\mathrm{PC} 自增 $4$。

输出端口也只有两个：

- `pc_data[31:0]`：$\mathrm{PC}$ 寄存器当前的值；
- `instr[31:0]`：取出的指令机器码。

可以参考下面的实现。因为默认情况下 Logisim 的寄存器元件初态都是值为 $0$，我们需要将其手动平移 $\mathrm{0x3000}$。

:::figure[IFU 模块实现]{#p3-ifu-implementation}

:::include[figures/p3-ifu-implementation.md]

:::

### DM

DM 的实现就更容易了，基本上只是给 Logisim 自带的 RAM 封装了一层。我们需要的输入端口有：

- `mem_addr[31:0]`：访问 DM 的地址；
- `mem_we`：写入使能信号；
- `mem_wd[31:0]`：写入数据。

DM 的输出端口只有 `mem_data[31:0]` 表示读取出的字节。

由于实际 DM 的大小没有 $2^{32}$，并且要求读取地址是字地址，在 DM 的内部还需要用分线器稍微截取一下 `mem_addr`。其他部分基本上就是连接到 RAM 对应的接口即可。

参考实现：

:::figure[DM 模块实现]{#p3-dm-implementation}

:::include[figures/p3-dm-implementation.md]

:::

### DEC

DEC 只需要用 splitter 拆线就行了。输入信号只有 `instr[31:0]`，输出就是根据 MIPS 的解码规则，拆分出来 `opcode[5:0]`, `rs[4:0]`, `rt[4:0]`, `rd[4:0]`, `shamt[4:0]`, `funct[5:0]`, `imm[15:0]`，以及跳转目标 `jmm[25:0]`。

:::figure[DEC 模块实现]{#p3-dec-implementation}

:::include[figures/p3-dec-implementation.md]

:::

如果你乐意的话，也可以把 DEC 输出加上 `imm` 的零扩展和符号扩展。

### GRF

GRF 就很简单了，课下都要求造过的。输入信号是：

- `rs[4:0]`：第一个读地址；
- `rt[4:0]`：第二个读地址；
- `reg_we`：写入使能信号；
- `reg_addr[4:0]`：写入地址；
- `reg_wd[31:0]`：写入数据。

输出信号是：

- `rs_data[31:0]`：第一个读出数据；
- `rt_data[31:0]`：第二个读出数据。

实现方法呢，基本上就是雷霆大 MUX。

:::figure[GRF 模块实现]{#p3-grf-implementation}

:::include[figures/p3-grf-implementation.md]

:::

### ALU

接下来是 ALU。ALU 本身逻辑很简单，但是在此之前，我们讲解一下如何方便地处理“某个输入选择多种可能的输出”这种东西。

当然，这种东西一般使用 MUX 实现，但是 MUX 的每个端口都对应不同的信号，这会导致你无法在 Logisim 中使用相同 label 的 tunnel 连接它们。要么你就得起十几个不同名字的 tunnel，要么你就得老老实实拉大电线——而这二者都不是我们希望的。

于是，我们需要隆重介绍三态（Tri-state）电路：一根电线除了高电平、低电平之外，还有一类状态就是“未驱动”，即没有任何外部电压去将其点位固定到高或者低。一根电线可以连接多个输入源，只要这些输入源中最多只有一个是被驱动的，这根电线就不会产生任何冲突错误。

我们可以使用 Logisim 中的 controlled buffer 来实现“开关”的功能：当 control 输入为高电平时，输出原样传递输入电平；否则，输出是未驱动状态。controlled buffer 的底层实现实际上是两个 MOS 管并联。

:::figure[Controlled buffer]{#p3-controlled-buffer}

:::include[figures/p3-controlled-buffer.md]

:::

此外，我们还可以使用下拉（上拉）电阻，来设置电线未驱动时的“默认值”。

知道三态电路之后，我们就可以将所有待选择的信号都连到同一个线上，然后对于每个信号，用一个 controlled buffer 控制其是否有效即可。比如，下面是一个参考的 ALU 实现：

:::figure[ALU 模块实现]{#p3-alu-implementation}

:::include[figures/p3-alu-implementation.md]

:::

### CTRL

最后，我们来到了 CTRL 模块。CTRL 模块是整个单周期 CPU 的核心组件，里面包含了所有指令的控制逻辑。

首先看看 CTRL 需要哪些输入和输出。输入中我们需要获取其他模块的产出结果，这就包含当前的 $\mathrm{PC}$ 值、指令拆分出的各个字段、寄存器堆的读取数据、DM 的读取数据等等。总结一下：

- `pc_data[31:0]`：当前 $\mathrm{PC}$；
- `opcode[5:0]`, `rs[4:0]`, `rt[4:0]`, `rd[4:0]`, `shamt[4:0]`, `funct[5:0]`, `imm[15:0]`, `jmm[25:0]`：指令的各个字段；
- `rs_data[31:0]`, `rt_data[31:0]`：GRF 读出的值；
- `mem_data[31:0]`：DM 读出的值；
- `alu_res[31:0]`：ALU 的计算结果。

至于输出信号，其实就是所有需要提供给其它模块的控制信号，包括：

- `reg_we`, `reg_addr[4:0]`, `reg_wd[31:0]`：控制写入 GRF 的信号；
- `mem_we`, `mem_addr[4:0]`, `mem_wd[31:0]`：控制 DM 读写的信号；
- `alu_op`, `alu_A[31:0]`, `alu_B[31:0]`：传递给 ALU 的操作类型和操作数；
- `pc_we`, `pc_wd[31:0]`：给 IFU 模块的 $\mathrm{PC}$ 写入控制。

在 CTRL 的内部实现，我们可以开始充分使用 ALU 中已经实践过的三态小技巧了。每一个输出信号都使用三态电路进行结果整合，用下拉电阻设置默认值 $0$。然后，对于每一个指令，我们都有一个相同的激活信号，这个激活信号的来源是 `opcode` 和 `funct` 与预设值的比较。我们将这个激活信号的电线围出一个框，表示框内是某个指令的组合逻辑，就得到了经典*绿框写法*：

:::figure[绿框]{#p3-green-box}

:::include[figures/p3-green-box.md]

:::

加指令的时候，我们只需要先复制一遍模板，修改 `opcode` 和 `funct` 的判断，然后在框里面填上组合逻辑，输出直接连到对应的 tunnel，然后前面用一个以激活信号作为控制电平的 controlled buffer 即可。

接下来是 P3 课下要求完成的指令的实现：

:::figure[ADD 指令实现]{#p3-ctrl-add}

:::include[figures/p3-ctrl-add.md]

:::

:::figure[SUB 指令实现]{#p3-ctrl-sub}

:::include[figures/p3-ctrl-sub.md]

:::

:::figure[ORI 指令实现]{#p3-ctrl-ori}

:::include[figures/p3-ctrl-ori.md]

:::

:::figure[LUI 指令实现]{#p3-ctrl-lui}

:::include[figures/p3-ctrl-lui.md]

:::

:::figure[LW 指令实现]{#p3-ctrl-lw}

:::include[figures/p3-ctrl-lw.md]

:::

:::figure[SW 指令实现]{#p3-ctrl-sw}

:::include[figures/p3-ctrl-sw.md]

:::

:::figure[BEQ 指令实现]{#p3-ctrl-beq}

:::include[figures/p3-ctrl-beq.md]

:::

后续课上加指令也是完全一样的套路，直接题目说要加什么就直接加什么即可。

### 顶层连接

现在，让我们把之前的内容结合起来！

:::figure[MIPS 单周期 CPU 顶层连接]{#p3-toplevel}

:::include[figures/p3-toplevel.md]

:::

恭喜你通关 P3。

## P4

P4 和 P3 没有什么本质区别，基本上只需要将 Logisim 直接翻译成 Verilog 即可。

在实现 Verilog 的时候有一些小技巧：

- 比起直接用 `assign` 处理组合逻辑，使用 `always @(*)` 块通常可以完美替代，并且更加方便；
- Verilog 具有强大的综合能力，你可以放心使用循环、分支、阻塞赋值等特性；
- 使用宏可以很方便地简化代码，增强可读性。

### IFU

在 Verilog 中，你不需要考虑复杂的寄存器连线了，基本上直接把 `reg` 变量当作 C 语言中的变量用即可。同时，ROM 元件也只需要一个简单的 `reg` 数组即可。

```verilog
module IFU(
    input clk,
    input reset,
    input we,
    input [31:0] wd,
    output reg [31:0] pc,
    output [31:0] instr
    );

    reg [31:0] mem[0:4095];

    assign instr = mem[pc[13:2]];

	initial $readmemh("code.txt", mem);

    always @(posedge clk) begin
        if (reset) begin
            pc <= 32'h00003000;
        end else if (we) begin
            pc <= wd;
        end else begin
            pc <= pc + 4;
        end
    end
endmodule
```

### DM

同样，使用 `reg` 数组实现 RAM。

```verilog
module DM(
    input clk,
    input reset,
	input [31:0] pc,
    input we,
    input [31:0] addr,
    input [31:0] wd,
    output [31:0] data
    );

    reg [31:0] mem[0:3071];
    integer i;

    assign data = mem[addr[13:2]];

    always @(posedge clk) begin
        if (reset) begin
            for (i = 0; i < 3072; i = i + 1) mem[i] <= 0;
        end else if (we) begin
            mem[addr[13:2]] <= wd;
            $display("@%h: *%h <= %h", pc, addr, wd);
        end
    end
endmodule
```

### GRF

很搞笑的一点是，做到现在你会发现，IFU、DM、GRF 并没有什么很大的区别。

```verilog
module GRF(
    input clk,
    input reset,
	input [31:0] pc,
    input we,
    input [4:0] rs,
    input [4:0] rt,
    input [4:0] rd,
    input [31:0] wd,
    output [31:0] rs_data,
    output [31:0] rt_data
    );

    reg [31:0] regs[0:31];
    integer i;

    assign rs_data = regs[rs];
    assign rt_data = regs[rt];

    always @(posedge clk) begin
        if (reset) begin
            for (i = 0; i < 32; i = i + 1) regs[i] <= 0;
        end else if (we && rd != 0) begin
            regs[rd] <= wd;
            $display("@%h: $%d <= %h", pc, rd, wd);
        end
    end
endmodule
```

### ALU

在定义 ALU 之前，我们需要使用一套编码来定义 ALU 的操作码，我们可以使用宏来获得更好的语义友好度。新建一个文件 `defines.vh` 用来存放宏定义：

```verilog
`define ALU_ADD 4'd0
`define ALU_SUB 4'd1
`define ALU_AND 4'd2
`define ALU_OR  4'd3
`define ALU_XOR 4'd4
```

然后在其他源文件中，使用 `` `include "defines.vh" `` 来引入这些内容。

```verilog
`include "defines.vh"

module ALU(
    input [3:0] op,
    input [31:0] a,
    input [31:0] b,
    output reg [31:0] res
    );

    always @(*) begin
        case (op)
            `ALU_ADD: res = a + b;
            `ALU_SUB: res = a - b;
            `ALU_AND: res = a & b;
            `ALU_OR: res = a | b;
            `ALU_XOR: res = a ^ b;
            default: res = 0;
        endcase
    end
endmodule
```

这里要留一个默认值的原因是，若不留默认值，Verilog 会要求 `res` 保持原值，这回综合出锁存器。而我们希望能综合到一个纯粹的组合逻辑。

### CTRL

诶？DEC 模块呢？

是这样的先生，因为在 Verilog 里面拆线实在是太若只了，所以我们不需要一个额外的模块，直接内嵌到 CTRL 就行了。

```verilog
`include "defines.vh"

module CTRL(
    input [31:0] pc,
    input [31:0] instr,
    input [31:0] rs_data,
    input [31:0] rt_data,
    input [31:0] mem_data,
	input [31:0] alu_data,
	output reg [3:0] alu_op,
	output reg [31:0] alu_a,
	output reg [31:0] alu_b,
    output reg [4:0] reg_addr,
    output reg reg_we,
    output reg [31:0] reg_wd,
    output reg [31:0] mem_addr,
    output reg mem_we,
    output reg [31:0] mem_wd,
    output reg pc_we,
    output reg [31:0] pc_wd
    );

    wire [5:0] opcode = instr[31:26];
    wire [4:0] rs = instr[25:21];
    wire [4:0] rt = instr[20:16];
    wire [4:0] rd = instr[15:11];
    wire [4:0] shamt = instr[10:6];
    wire [5:0] funct = instr[5:0];
    wire [15:0] imm = instr[15:0];
    wire [25:0] jmm = instr[25:0];

    wire [31:0] imm_zero_ext = {{16{1'b0}}, imm};
    wire [31:0] imm_sign_ext = {{16{imm[15]}}, imm};
    wire [31:0] pc4 = pc + 4;

    always @(*) begin
        alu_op = 0;
        alu_a = 0;
        alu_b = 0;
        reg_addr = 0;
        reg_we = 0;
        reg_wd = 0;
        mem_addr = 0;
        mem_we = 0;
        mem_wd = 0;
        pc_we = 0;
        pc_wd = 0;

        case (opcode)
            6'b000000: case (funct) // special
                6'b100000: begin // add
                    alu_op = `ALU_ADD;
                    alu_a = rs_data;
                    alu_b = rt_data;
                    reg_addr = rd;
                    reg_we = 1;
                    reg_wd = alu_data;
                end
                6'b100010: begin // sub
                    alu_op = `ALU_SUB;
                    alu_a = rs_data;
                    alu_b = rt_data;
                    reg_addr = rd;
                    reg_we = 1;
                    reg_wd = alu_data;
                end
                6'b001000: begin // jr
                    pc_we = 1;
                    pc_wd = rs_data;
                end
            endcase
            6'b001101: begin // ori
                alu_op = `ALU_OR;
                alu_a = rs_data;
                alu_b = imm_zero_ext;
                reg_addr = rt;
                reg_we = 1;
                reg_wd = alu_data;
            end
            6'b100011: begin // lw
                mem_addr = rs_data + imm_sign_ext;
                reg_addr = rt;
                reg_we = 1;
                reg_wd = mem_data;
            end
            6'b101011: begin // sw
                mem_addr = rs_data + imm_sign_ext;
                mem_we = 1;
                mem_wd = rt_data;
            end
            6'b001111: begin // lui
                reg_addr = rt;
                reg_we = 1;
                reg_wd = {imm, {16{1'b0}}};
            end
            6'b000100: begin // beq
                pc_we = (rs_data == rt_data);
                pc_wd = pc4 + (imm_sign_ext << 2);
            end
            6'b000011: begin // jal
                reg_addr = 31;
                reg_we = 1;
                reg_wd = pc4;
                pc_we = 1;
                pc_wd = {pc4[31:28], jmm, 2'b00};
            end
        endcase
    end
endmodule
```

### 顶层连接

最后，让我们把它们连接起来！

```verilog
module mips(
    input clk,
    input reset
    );

    wire [31:0] pc, instr;
    wire [31:0] rs_data, rt_data, mem_data, alu_data;
    wire [3:0] alu_op;
    wire [31:0] alu_a, alu_b;
    wire [4:0] reg_addr;
    wire reg_we;
    wire [31:0] reg_wd;
    wire [31:0] mem_addr;
    wire mem_we;
    wire [31:0] mem_wd;
    wire pc_we;
    wire [31:0] pc_wd;

    IFU ifu(
        .clk(clk),
        .reset(reset),
        .we(pc_we),
        .wd(pc_wd),
        .pc(pc),
        .instr(instr)
    );

    DM dm(
        .clk(clk),
        .reset(reset),
        .pc(pc),
        .we(mem_we),
        .addr(mem_addr),
        .wd(mem_wd),
        .data(mem_data)
    );

    GRF grf(
        .clk(clk),
        .reset(reset),
        .pc(pc),
        .we(reg_we),
        .rs(instr[25:21]),
        .rt(instr[20:16]),
        .rd(reg_addr),
        .wd(reg_wd),
        .rs_data(rs_data),
        .rt_data(rt_data)
    );

    ALU alu(
        .op(alu_op),
        .a(alu_a),
        .b(alu_b),
        .res(alu_data)
    );

    CTRL ctrl(
        .pc(pc),
        .instr(instr),
        .rs_data(rs_data),
        .rt_data(rt_data),
        .mem_data(mem_data),
        .alu_data(alu_data),
        .alu_op(alu_op),
        .alu_a(alu_a),
        .alu_b(alu_b),
        .reg_addr(reg_addr),
        .reg_we(reg_we),
        .reg_wd(reg_wd),
        .mem_addr(mem_addr),
        .mem_we(mem_we),
        .mem_wd(mem_wd),
        .pc_we(pc_we),
        .pc_wd(pc_wd)
    );
endmodule
```

恭喜你通关 P4……？

### 加指令练习

我们简单讲一下 P4 的加指令。

> `bibsrt` 指令（R 型）
>
> 将 `GPR[rt]` 按照 $4$ 位切成 $8$ 段，形成一个长度为 $8$ 的序列。若 `rs` 中包含奇数个 $1$，将序列小到大排序；否则，将序列从大到小排序。然后将排序后的序列重新拼接成字，写入 `GPR[rd]`。

这是一个算术运算类型的指令，我们只需要在 ALU 中增加一个运算即可。假设 `alu_a` 传 `rs`（注意不是 `GPR[rs]`），`alu_b` 传 `GRF[rt]`，我们只需要做一个选择排序即可：

```verilog
`include "defines.vh"

module ALU(
    input [3:0] op,
    input [31:0] a,
    input [31:0] b,
    output reg [31:0] res
    );

    integer i, j, tmp;
    integer arr[0:7];

    always @(*) begin
        case (op)
            `ALU_ADD: res = a + b;
            `ALU_SUB: res = a - b;
            `ALU_AND: res = a & b;
            `ALU_OR: res = a | b;
            `ALU_XOR: res = a ^ b;
            `ALU_BIBSRT: begin // 增加的部分
                for (i = 0; i < 8; i = i + 1) arr[i] = b[4 * i +: 4];
                if ((^a) == 1) begin
                    // increasing
                    for (i = 0; i < 8; i = i + 1) begin
                        for (j = i + 1; j < 8; j = j + 1) begin
                            if (arr[i] > arr[j]) begin
                                tmp = arr[i];
                                arr[i] = arr[j];
                                arr[j] = tmp;
                            end
                        end
                    end
                end else begin
                    // decreasing
                    for (i = 0; i < 8; i = i + 1) begin
                        for (j = i + 1; j < 8; j = j + 1) begin
                            if (arr[i] < arr[j]) begin
                                tmp = arr[i];
                                arr[i] = arr[j];
                                arr[j] = tmp;
                            end
                        end
                    end
                end
                for (i = 0; i < 8; i = i + 1) res[4 * i +: 4] = arr[i];
            end
            default: res = 0;
        endcase
    end
endmodule
```

这里就体现出 Verilog 的方便性了：你只需要某种程度上当作 C 写，最终综合成组合逻辑的事情交给综合器解决。

## P5

### 概览

现在我们开始从单周期转向五级流水线 CPU。单周期 CPU 虽然直观，但是时钟周期长度被很严重地限制了，在一个时钟周期内，需要完成取指令、解码、控制信号生成、寄存器堆和 DM 写入的所有操作，延迟很大。

为了提高 CPU 的吞吐量，我们将指令的执行分为若干个阶段，一个周期只执行一个阶段，指令一条条顺次地“流水”过各个阶段。使用流水线后，CPU 时钟周期的要求从不小于完整延迟降低到了不小于最长的阶段的延迟，CPU 的最高允许频率大幅增加了，指令吞吐量也相应增加。

BUAA 计组实现的是五级流水线，分为下面的阶段，即**流水级**：

- IF：维护 $\mathrm{PC}$ 寄存器，实现取指令；
- ID：解码指令机器码，读取寄存器堆，处理分支跳转，处理阻塞；
- EX：进行 ALU 运算；
- MEM：进行 DM 的读取和写入操作；
- WB：将寄存器值写回寄存器堆；

| 指令 \ 周期 |  1  |  2  |  3  |  4  |  5  |  6  |  7  |  8  |  9  |
| :---------- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `add`       | IF  | ID  | EX  | MEM | WB  |     |     |     |     |
| `sub`       |     | IF  | ID  | EX  | MEM | WB  |     |     |     |
| `ori`       |     |     | IF  | ID  | EX  | MEM | WB  |     |     |
| `lw`        |     |     |     | IF  | ID  | EX  | MEM | WB  |     |
| `sw`        |     |     |     |     | IF  | ID  | EX  | MEM | WB  |

流水级之间使用**流水寄存器**来前递信息：前一个流水级在时钟上升沿将结果写入流水寄存器，后一个流水级在下一个周期的组合逻辑中读取这些信息。那么每一个流水寄存器需要前递什么信息呢？

- IF/ID：需要前递 `pc` 和读取出的指令机器码 `instr`；
- ID/EX：需要前递 `pc`, `instr`，解码出来的指令类型 `instr_id`，以及读取出来的寄存器的值 `rs_data`, `rt_data`；
- EX/MEM：需要继续前递 `pc`, `instr`, `instr_id`, `rs_data`, `rt_data`。此外还要加上 EX 新算出来的内容，包括 ALU 运算结果 `alu_res`，得到的寄存器堆写入信号 `reg_addr`, `reg_wd`；
- MEM/WB：只需要前递 `pc` 和寄存器堆写入信号 `reg_addr`, `reg_wd` 即可。

此外，还会存在一些回传的信号。假设 $\mathrm{PC}$ 寄存器在 IF 内维护，寄存器堆在 ID 内维护：

- ID 级处理分支跳转，因此需要向 IF 级传入 `pc_we`, `pc_wd` 信号；
- WB 级需要写回寄存器堆，因此需要向 ID 级传入 `reg_addr`, `reg_wd` 信号。

这里我们有一些设计小巧思值得注意一下：

- 指令流水的时候，我们只流水 `instr_id` 和完整指令码 `instr`，至于指令码中的具体字段，我们在每个流水级中分别拆出来。这是因为拆线本身可以认为是没有额外延迟的，然后指令类型解码是一个组合逻辑，仍然具有较大延迟。因此我们选择把指令类型在 ID 中解码后，后面的直接流水下去，而几乎没有代价的拆字段就分散在每个流水级中，这样可以大幅减少流水寄存器的数量。
- 我们没有设计单独的寄存器写使能信号 `reg_we`。这是因为根据 MIPS 的设计，对 $0$ 号寄存器的写入是无效的。我们完全可以用 `reg_addr = 0` 来表达不写入的语义。这种写法在处理上更加统一，减少无效信息，也更方便后续的转发实现。

整体示意图如下：

:::figure[五级流水线概览]{#p5-pipeline-overview}

:::include[figures/p5-pipeline-overview.md]

:::

### 转发与阻塞

首先考虑转发。CO 实验的要求是*尽力转发*，也就是说，任何寄存器写入值一旦被产出，就要把它往前面所有需要的流水级转发。

会产出写入信号的流水级有且仅有 EX 和 MEM，因此我们需要从 EX/MEM 和 MEM/WB 流水寄存器引出几条数据通路前递到 ID、EX、MEM 级。为了方便处理转发，我们可以定义下面的宏：

```verilog
`define FORWARD(r, r_data_raw, r_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2) \
    wire [31:0] r_data = (fwd_addr1 == r && fwd_addr1 != 0) ? fwd_data1 : \
                         (fwd_addr2 == r && fwd_addr2 != 0) ? fwd_data2 : r_data_raw;
```

这里 `r` 代表要处理的寄存器编号，`r_data_raw` 表示当前读出来的 `r` 的值，`r_data` 表示处理转发之后真实值要放到哪个变量，`fwd_addrN`, `fwd_dataN` 表示后面流水级传递过来的信号，其中 1 比 2 优先级更高（更靠后的指令会覆盖更靠前的指令）。

这个宏的使用类似于：

```verilog
`FORWARD(rs, rs_data_raw, rs_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
`FORWARD(rt, rt_data_raw, rt_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
```

接下来考虑阻塞的控制。流水线中处理数据冒险的方法一般是使用 **AT 法**。对于某个寄存器 $r$，它具有两个值：

- $T_{\mathrm{new}}(r)$：还有多少个周期后，寄存器 $r$ 要写入的值被产出；
- $T_{\mathrm{use}}(r)$：还有多少个周期后，寄存器 $r$ 的值要被使用。

如果 $T_{\mathrm{use}} \ge T_{\mathrm{new}}$，那么我们的充分转发设计会保证指令流水到相应阶段的时候一定能够获取到最新的值。反之，这个指令就必须阻塞。

传统的写法一般需要列出一对 $T_{\mathrm{use}}$ 和 $T_{\mathrm{new}}$ 表，然后手动分类讨论。为了解耦合，我们可以直接在 ID 中维护一整套 $T_{\mathrm{new}}$ 计数器：

```verilog
reg [1:0] tnew[0:31];
reg [1:0] tnew_nxt[0:31];
```

其中，`tnew` 表示每个寄存器当前的 $T_{\mathrm{new}}$ 值，`tnew_nxt` 表示下一个周期 `tnew` 需要更新成什么值，默认值设置为 $\max\{0, T_{\mathrm{new}} - 1\}$。这里虽然 `tnew_nxt` 声明为 `reg`，但实际上它的值只由组合逻辑判断，不会产生额外锁存器。同时，`tnew` 的每个计数器只需要 $2$ 位，而且操作都是很简单的 $-1$ 和覆盖，估算一下可以发现延迟远远低于 ALU 中的 $32$ 位运算，因此即使考虑综合，这个计数器阵列也不会成为时钟周期的瓶颈。

我们再定义一个组合逻辑变量

```verilog
reg stall;
```

表示本周期是否需要阻塞，初始值设置为 $0$。再定义另外两个辅助宏：

```verilog
`define REQUIRES_REG(r, k) stall = stall | (r != 0 && tnew[r] > k)
`define MODIFIES_REG(r, k) tnew_nxt[r] = k
```

然后，我们就可以用声明式的方式使用这两个宏了：`REQUIRES_REG(r, k)` 表示当前这个指令需要在 `k` 个周期后使用寄存器 `r`；而 `MODIFIES_REG(r, k)` 表示当前这个指令会修改寄存器 `r`，且在 `k` 个周期后写入值才会产出。

我们处理阻塞的机制其实有点像一个自旋锁，因此我也比较喜欢把这里的阻塞处理直接称为加（读 / 写）锁。

至此，我们完成了转发与阻塞的解耦和抽象。不同的指令实现没有本质的区别，底层的设计都可以完美适配。加指令的过程中，不需要修改底层通路，只需要把接口填好即可。包括曾经毁灭了 BUAA 学子爱情的著名的 `jal` 转发在这里也不是什么需要额外考虑的事情。

下面我们先给出整体框架的 Verilog 代码实现。

### 通用宏定义

首先将前面介绍的解码、转发与常用宏定义整理进 `defines.vh`，这里先只保留框架所需的宏和 `NOP` 指令编号，后续每加一条指令再往里补充：

```verilog
`ifndef _DEFINES_VH_
`define _DEFINES_VH_

`define ALU_ADD  4'h0
`define ALU_SUB  4'h1
`define ALU_OR   4'h2
`define ALU_AND  4'h3
`define ALU_SLT  4'h4
`define ALU_SLTU 4'h5

`define INSTR_NOP 8'h00
// add new instruction IDs here

`define INSTR_DECODE(INSTR) \
    wire [5:0] opcode = INSTR[31:26]; \
    wire [4:0] rs = INSTR[25:21]; \
    wire [4:0] rt = INSTR[20:16]; \
    wire [4:0] rd = INSTR[15:11]; \
    wire [4:0] shamt = INSTR[10:6]; \
    wire [5:0] funct = INSTR[5:0]; \
    wire [15:0] imm = INSTR[15:0]; \
    wire [25:0] jmm = INSTR[25:0]; \
    wire [31:0] imm_sign_ext = {{16{imm[15]}}, imm}; \
    wire [31:0] imm_zero_ext = {{16{1'b0}}, imm};

`define FORWARD(r, r_data_raw, r_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2) \
    wire [31:0] r_data = (fwd_addr1 == r && fwd_addr1 != 0) ? fwd_data1 : \
                         (fwd_addr2 == r && fwd_addr2 != 0) ? fwd_data2 : r_data_raw;

`endif
```

### IF 级实现

IF 级内部包含 `IFU` 以及 `IF/ID` 流水寄存器。当 `stall` 有效时，保持 `pc` 和 `IF/ID` 寄存器不变：

```verilog
module IFU(
    input clk,
    input reset,
    input en,
    input we,
    input [31:0] wd,
    output reg [31:0] pc,
    output [31:0] instr
    );

    reg [31:0] mem[0:4095];

    assign instr = mem[pc[13:2]];

    initial $readmemh("code.txt", mem);

    always @(posedge clk) begin
        if (reset) begin
            pc <= 32'h00003000;
        end else if (en) begin
            if (we) begin
                pc <= wd;
            end else begin
                pc <= pc + 32'h00000004;
            end
        end
    end
endmodule
```

```verilog
`include "defines.vh"

module A_IF(
    input clk,
    input reset,
    input pc_we,
    input [31:0] pc_wd,
    input stall,

    output reg [31:0] instr_out,
    output reg [31:0] pc_out
    );

    wire [31:0] pc;
    wire [31:0] instr;

    IFU ifu(
        .clk(clk),
        .reset(reset),
        .en(!stall),
        .we(pc_we),
        .wd(pc_wd),
        .pc(pc),
        .instr(instr)
    );

    always @(posedge clk) begin
        if (reset) begin
            instr_out <= 0;
            pc_out <= 0;
        end else if (!stall) begin
            instr_out <= instr;
            pc_out <= pc;
        end
    end
endmodule
```

### ID 级实现

ID 级包含 `GRF`、指令译码、转发、分支跳转与基于 `tnew` 的阻塞控制，以及 `ID/EX` 流水寄存器。由于我们在 ID 级外层通过 `FORWARD` 已经处理了来自 `EX/MEM` 和 `MEM/WB` 的转发，这里的 `GRF` 不需要内部转发：

```verilog
module GRF(
    input clk,
    input reset,
    input [31:0] pc,
    input [4:0] rs,
    input [4:0] rt,
    input [4:0] rd,
    input [31:0] wd,
    output [31:0] rs_data,
    output [31:0] rt_data
    );

    reg [31:0] gpr[0:31];
    integer i;

    assign rs_data = gpr[rs];
    assign rt_data = gpr[rt];

    always @(posedge clk) begin
        if (reset) begin
            for (i = 0; i < 32; i = i + 1) gpr[i] <= 0;
        end else if (rd != 0) begin
            gpr[rd] <= wd;
            $display("@%h: $%d <= %h", pc, rd, wd);
        end
    end
endmodule
```

当 `stall` 为高电平时，`ID/EX` 流水寄存器需要插入一个空泡，并且 `tnew` 仅做自减：

```verilog
`include "defines.vh"

module B_ID(
    input clk,
    input reset,
    input [31:0] instr,
    input [31:0] pc,

    input [4:0] fwd_addr1,
    input [31:0] fwd_data1,
    input [4:0] fwd_addr2,
    input [31:0] fwd_data2,

    input [31:0] wb_pc,
    input [4:0] wb_addr,
    input [31:0] wb_wd,

    output reg stall,
    output reg [31:0] instr_out,
    output reg [7:0] instr_id_out,
    output reg [31:0] pc_out,
    output reg [31:0] rs_data_out,
    output reg [31:0] rt_data_out,
    output reg pc_we,
    output reg [31:0] pc_wd
    );

    `INSTR_DECODE(instr)
    wire [31:0] rs_data_raw;
    wire [31:0] rt_data_raw;
    `FORWARD(rs, rs_data_raw, rs_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    `FORWARD(rt, rt_data_raw, rt_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    wire [31:0] pc4 = pc + 4;

    reg [1:0] tnew[0:31];
    reg [1:0] tnew_nxt[0:31];
    reg [7:0] instr_id;

    integer i, j;

    GRF grf(
        .clk(clk),
        .reset(reset),
        .pc(wb_pc),
        .rs(rs),
        .rt(rt),
        .rd(wb_addr),
        .wd(wb_wd),
        .rs_data(rs_data_raw),
        .rt_data(rt_data_raw)
    );

    always @(*) begin
        instr_id = `INSTR_NOP;
        case (opcode)
            // add new instruction decode rule here
        endcase
    end

`define REQUIRES_REG(r, k) stall = stall | (r != 0 && tnew[r] > k)
`define MODIFIES_REG(r, k) tnew_nxt[r] = k
`define DEC_CNT(c) ((c) == 0 ? 0 : (c) - 1)

    always @(*) begin
        pc_we = 0;
        pc_wd = 0;
        stall = 0;
        for (i = 0; i < 32; i = i + 1) tnew_nxt[i] = `DEC_CNT(tnew[i]);
        case (instr_id)
            // add new instruction logic here
            //   remember to `REQUIRES_REG
            //   remember to `MODIFIES_REG
        endcase
    end

    always @(posedge clk) begin
        if (reset) begin
            instr_out <= 0;
            instr_id_out <= `INSTR_NOP;
            pc_out <= 0;
            rs_data_out <= 0;
            rt_data_out <= 0;
            for (j = 0; j < 32; j = j + 1) tnew[j] <= 0;
        end else if (stall) begin
            instr_out <= 0;
            instr_id_out <= `INSTR_NOP;
            pc_out <= pc;
            rs_data_out <= 0;
            rt_data_out <= 0;
            for (j = 0; j < 32; j = j + 1) tnew[j] <= `DEC_CNT(tnew[j]);
        end else begin
            instr_out <= instr;
            instr_id_out <= instr_id;
            pc_out <= pc;
            rs_data_out <= rs_data;
            rt_data_out <= rt_data;
            for (j = 0; j < 32; j = j + 1) tnew[j] <= tnew_nxt[j];
        end
    end
endmodule
```

### EX 级实现

EX 级内部包含 `ALU`、组合控制逻辑以及 `EX/MEM` 流水寄存器：

```verilog
`include "defines.vh"

module ALU(
    input [3:0] op,
    input [31:0] a,
    input [31:0] b,
    output reg [31:0] res
    );

    always @(*) begin
        res = 0;
        case (op)
            `ALU_ADD: res = a + b;
            `ALU_SUB: res = a - b;
            `ALU_OR: res = a | b;
            `ALU_AND: res = a & b;
            `ALU_SLT: res = ($signed(a) < $signed(b)) ? 1 : 0;
            `ALU_SLTU: res = (a < b) ? 1 : 0;
        endcase
    end
endmodule
```

```verilog
`include "defines.vh"

module C_EX(
    input clk,
    input reset,
    input [31:0] instr,
    input [7:0] instr_id,
    input [31:0] pc,
    input [31:0] rs_data_in,
    input [31:0] rt_data_in,

    input [4:0] fwd_addr1,
    input [31:0] fwd_data1,
    input [4:0] fwd_addr2,
    input [31:0] fwd_data2,

    output reg [31:0] instr_out,
    output reg [7:0] instr_id_out,
    output reg [31:0] pc_out,
    output reg [4:0] reg_addr_out,
    output reg [31:0] reg_wd_out,
    output reg [31:0] rs_data_out,
    output reg [31:0] rt_data_out,
    output reg [31:0] alu_res_out
    );

    `INSTR_DECODE(instr)
    `FORWARD(rs, rs_data_in, rs_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    `FORWARD(rt, rt_data_in, rt_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    wire [31:0] alu_res;

    reg [3:0] alu_op;
    reg [31:0] alu_a, alu_b;
    reg [4:0] reg_addr;
    reg [31:0] reg_wd;

    ALU alu(
        .op(alu_op),
        .a(alu_a),
        .b(alu_b),
        .res(alu_res)
    );

    always @(*) begin
        alu_op = 0;
        alu_a = 0;
        alu_b = 0;
        reg_addr = 0;
        reg_wd = 0;
        case (instr_id)
            // add new instruction logic here
        endcase
    end

    always @(posedge clk) begin
        if (reset) begin
            instr_out <= 0;
            instr_id_out <= `INSTR_NOP;
            pc_out <= 0;
            reg_addr_out <= 0;
            reg_wd_out <= 0;
            rs_data_out <= 0;
            rt_data_out <= 0;
            alu_res_out <= 0;
        end else begin
            instr_out <= instr;
            instr_id_out <= instr_id;
            pc_out <= pc;
            reg_addr_out <= reg_addr;
            reg_wd_out <= reg_wd;
            rs_data_out <= rs_data;
            rt_data_out <= rt_data;
            alu_res_out <= alu_res;
        end
    end
endmodule
```

### MEM 级实现

MEM 级内部实例化数据存储器 `DM`，根据需要更新 `reg_addr`、`reg_wd`，并通过 `MEM/WB` 流水寄存器将 `pc`、`reg_addr`、`reg_wd` 传递到 WB 级：

```verilog
module DM(
    input clk,
    input reset,
    input [31:0] pc,
    input we,
    input [31:0] addr,
    input [31:0] wd,
    output [31:0] data
    );

    reg [31:0] mem[0:3071];
    integer i;

    assign data = mem[addr[13:2]];

    always @(posedge clk) begin
        if (reset) begin
            for (i = 0; i < 3072; i = i + 1) mem[i] <= 0;
        end else if (we) begin
            mem[addr[13:2]] <= wd;
            $display("@%h: *%h <= %h", pc, addr, wd);
        end
    end
endmodule
```

```verilog
`include "defines.vh"

module D_MEM(
    input clk,
    input reset,
    input [31:0] instr,
    input [7:0] instr_id,
    input [31:0] pc,
    input [4:0] reg_addr_in,
    input [31:0] reg_wd_in,
    input [31:0] rs_data_in,
    input [31:0] rt_data_in,
    input [31:0] alu_res_in,

    input [4:0] fwd_addr1,
    input [31:0] fwd_data1,
    input [4:0] fwd_addr2,
    input [31:0] fwd_data2,

    output reg [31:0] pc_out,
    output reg [4:0] reg_addr_out,
    output reg [31:0] reg_wd_out
    );

    `INSTR_DECODE(instr)
    `FORWARD(rs, rs_data_in, rs_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    `FORWARD(rt, rt_data_in, rt_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)

    reg mem_we;
    reg [31:0] mem_addr;
    reg [31:0] mem_wd;
    wire [31:0] mem_data;

    reg [4:0] reg_addr;
    reg [31:0] reg_wd;

    DM dm(
        .clk(clk),
        .reset(reset),
        .pc(pc),
        .we(mem_we),
        .addr(mem_addr),
        .wd(mem_wd),
        .data(mem_data)
    );

    always @(*) begin
        mem_we = 0;
        mem_addr = 0;
        mem_wd = 0;
        reg_addr = reg_addr_in;
        reg_wd = reg_wd_in;
        case (instr_id)
            // add new instruction logic here
        endcase
    end

    always @(posedge clk) begin
        if (reset) begin
            pc_out <= 0;
            reg_addr_out <= 0;
            reg_wd_out <= 0;
        end else begin
            pc_out <= pc;
            reg_addr_out <= reg_addr;
            reg_wd_out <= reg_wd;
        end
    end
endmodule
```

### 顶层连接

最后在 `mips` 模块中直接实例化四个流水级并连接各组转发与写回通路即可：

```verilog
module mips(
    input clk,
    input reset
    );

    wire [31:0] if_instr;
    wire [31:0] if_pc;

    wire id_stall;
    wire [31:0] id_instr;
    wire [7:0] id_instr_id;
    wire [31:0] id_pc;
    wire [31:0] id_rs_data;
    wire [31:0] id_rt_data;
    wire id_pc_we;
    wire [31:0] id_pc_wd;

    wire [31:0] ex_instr;
    wire [7:0] ex_instr_id;
    wire [31:0] ex_pc;
    wire [4:0] ex_reg_addr;
    wire [31:0] ex_reg_wd;
    wire [31:0] ex_rs_data;
    wire [31:0] ex_rt_data;
    wire [31:0] ex_alu_res;

    wire [31:0] mem_pc;
    wire [4:0] mem_reg_addr;
    wire [31:0] mem_reg_wd;

    A_IF a_if(
        .clk(clk),
        .reset(reset),
        .pc_we(id_pc_we),
        .pc_wd(id_pc_wd),
        .stall(id_stall),
        .instr_out(if_instr),
        .pc_out(if_pc)
    );

    B_ID b_id(
        .clk(clk),
        .reset(reset),
        .instr(if_instr),
        .pc(if_pc),
        .fwd_addr1(ex_reg_addr),
        .fwd_data1(ex_reg_wd),
        .fwd_addr2(mem_reg_addr),
        .fwd_data2(mem_reg_wd),
        .wb_pc(mem_pc),
        .wb_addr(mem_reg_addr),
        .wb_wd(mem_reg_wd),
        .stall(id_stall),
        .instr_out(id_instr),
        .instr_id_out(id_instr_id),
        .pc_out(id_pc),
        .rs_data_out(id_rs_data),
        .rt_data_out(id_rt_data),
        .pc_we(id_pc_we),
        .pc_wd(id_pc_wd)
    );

    C_EX c_ex(
        .clk(clk),
        .reset(reset),
        .instr(id_instr),
        .instr_id(id_instr_id),
        .pc(id_pc),
        .rs_data_in(id_rs_data),
        .rt_data_in(id_rt_data),
        .fwd_addr1(ex_reg_addr),
        .fwd_data1(ex_reg_wd),
        .fwd_addr2(mem_reg_addr),
        .fwd_data2(mem_reg_wd),
        .instr_out(ex_instr),
        .instr_id_out(ex_instr_id),
        .pc_out(ex_pc),
        .reg_addr_out(ex_reg_addr),
        .reg_wd_out(ex_reg_wd),
        .rs_data_out(ex_rs_data),
        .rt_data_out(ex_rt_data),
        .alu_res_out(ex_alu_res)
    );

    D_MEM d_mem(
        .clk(clk),
        .reset(reset),
        .instr(ex_instr),
        .instr_id(ex_instr_id),
        .pc(ex_pc),
        .reg_addr_in(ex_reg_addr),
        .reg_wd_in(ex_reg_wd),
        .rs_data_in(ex_rs_data),
        .rt_data_in(ex_rt_data),
        .alu_res_in(ex_alu_res),
        .fwd_addr1(mem_reg_addr),
        .fwd_data1(mem_reg_wd),
        .fwd_addr2(5'b0),
        .fwd_data2(32'b0),
        .pc_out(mem_pc),
        .reg_addr_out(mem_reg_addr),
        .reg_wd_out(mem_reg_wd)
    );
endmodule
```

### 加指令

P5 要求添加的指令为 `add`, `sub`, `ori`, `lw`, `sw`, `beq`, `lui`, `jal`, `jr`, `nop`。

首先，在 `defines.vh` 中添加指令类型对应的编码：

```verilog
`define INSTR_NOP 8'h00
`define INSTR_ADD 8'h01
`define INSTR_SUB 8'h02
`define INSTR_ORI 8'h03
`define INSTR_LW  8'h04
`define INSTR_SW  8'h05
`define INSTR_LUI 8'h06
`define INSTR_BEQ 8'h07
`define INSTR_JAL 8'h08
`define INSTR_JR  8'h09
```

然后在 ID 模块中，先添加指令类型解码的逻辑，这里使用两个 `case` 嵌套：

```verilog
case (opcode)
    6'b000000: begin
        case (funct)
            6'b000000: instr_id = `INSTR_NOP;
            6'b100000: instr_id = `INSTR_ADD;
            6'b100010: instr_id = `INSTR_SUB;
            6'b001000: instr_id = `INSTR_JR;
        endcase
    end
    6'b001101: instr_id = `INSTR_ORI;
    6'b100011: instr_id = `INSTR_LW;
    6'b101011: instr_id = `INSTR_SW;
    6'b001111: instr_id = `INSTR_LUI;
    6'b000100: instr_id = `INSTR_BEQ;
    6'b000011: instr_id = `INSTR_JAL;
endcase
```

接下来处理锁。对于一般的算术逻辑，使用延迟和结果产出延迟都是 $+1$；对于跳转，因为使用了分支提前 + 延迟槽的设计，使用延迟是 $0$；对于 `lw`，产出延迟是 $+2$；对于 `sw`，使用延迟是 `+2`。依次使用 `REQUIRES_REG`, `MODIFIES_REG` 进行声明即可：

```verilog
case (instr_id)
    `INSTR_ADD: begin
        `REQUIRES_REG(rs, 1);
        `REQUIRES_REG(rt, 1);
        `MODIFIES_REG(rd, 1);
    end
    `INSTR_SUB: begin
        `REQUIRES_REG(rs, 1);
        `REQUIRES_REG(rt, 1);
        `MODIFIES_REG(rd, 1);
    end
    `INSTR_ORI: begin
        `REQUIRES_REG(rs, 1);
        `MODIFIES_REG(rt, 1);
    end
    `INSTR_LW: begin
        `REQUIRES_REG(rs, 1);
        `MODIFIES_REG(rt, 2);
    end
    `INSTR_SW: begin
        `REQUIRES_REG(rs, 1);
        `REQUIRES_REG(rt, 2);
    end
    `INSTR_LUI: begin
        `MODIFIES_REG(rt, 1);
    end
    `INSTR_BEQ: begin
        `REQUIRES_REG(rs, 0);
        `REQUIRES_REG(rt, 0);
        pc_we = (rs_data == rt_data);
        pc_wd = pc4 + (imm_sign_ext << 2);
    end
    `INSTR_JAL: begin
        `MODIFIES_REG(31, 1);
        pc_we = 1;
        pc_wd = {pc4[31:28], jmm, 2'b00};
    end
    `INSTR_JR: begin
        `REQUIRES_REG(rs, 0);
        pc_we = 1;
        pc_wd = rs_data;
    end
endcase
```

然后进入 EX 级。只需要根据不同的指令，对应地填写上 `alu_a`, `alu_b`, `reg_addr`, `reg_wd` 这些控制信号的组合逻辑即可：

```verilog
case (instr_id)
    `INSTR_ADD: begin
        alu_op = `ALU_ADD;
        alu_a = rs_data;
        alu_b = rt_data;
        reg_addr = rd;
        reg_wd = alu_res;
    end
    `INSTR_SUB: begin
        alu_op = `ALU_SUB;
        alu_a = rs_data;
        alu_b = rt_data;
        reg_addr = rd;
        reg_wd = alu_res;
    end
    `INSTR_ORI: begin
        alu_op = `ALU_OR;
        alu_a = rs_data;
        alu_b = imm_zero_ext;
        reg_addr = rt;
        reg_wd = alu_res;
    end
    `INSTR_LW, `INSTR_SW: begin
        alu_op = `ALU_ADD;
        alu_a = rs_data;
        alu_b = imm_sign_ext;
    end
    `INSTR_LUI: begin
        reg_addr = rt;
        reg_wd = {imm, {16{1'b0}}};
    end
    `INSTR_JAL: begin
        reg_addr = 31;
        reg_wd = pc + 8;
    end
endcase
```

最后是 MEM 级，和 EX 级没有什么区别，也是根据指令语义，填上要读取的地址，再用读取出来的数据填上寄存器写回控制信号即可：

```verilog
case (instr_id)
    `INSTR_LW: begin
        mem_addr = alu_res_in;
        reg_addr = rt;
        reg_wd = mem_data;
    end
    `INSTR_SW: begin
        mem_we = 1;
        mem_addr = alu_res_in;
        mem_wd = rt_data;
    end
endcase
```

### 加指令 Extra

接下来我们看一下 2025 P5 T3 原题：

> `lwdx`（I 型）
>
> 指令规格为 `opcode[5:0] || base[4:0] || idx[4:0] || offset[15:0]`。伪代码如下：
>
> ```
> vaddr <- GPR[base] + signed_ext(offset)
> paddr <- vaddr[31:2] || 00
> memword <- Mem[paddr]
> target <- (((vaddr[6:2] ^ memword[4:0]) & 0x1E) + idx) mod 32
> GPR[target] <- memword
> ```

虽然很复杂，但是我们可以逐步拆解：

- IF 级，不需要更改；
- ID 级，没有跳转，只需要加读写锁即可。这里由于寄存器写入未知，我们可以直接给 $0 \sim 31$ 全部加上写入锁；
- EX 级，计算 `vaddr`；
- MEM 级，读出 `memword`，计算 `target`。

然后只需要逐个实现各个流水级的功能即可。首先在 `defines.vh` 中补充指令编码：

```verilog
`define INSTR_LWDX 8'h0a
```

然后在 `B_ID` 中补充译码与读写锁声明：

```verilog
// 指令译码
6'bxxxxxx: instr_id = `INSTR_LWDX;

// 冒险控制
`INSTR_LWDX: begin
    `REQUIRES_REG(rs, 1);
    for (i = 0; i < 32; i = i + 1) `MODIFIES_REG(i, 2);
end
```

接着在 `C_EX` 中计算 `vaddr`：

```verilog
`INSTR_LWDX: begin
    alu_op = `ALU_ADD;
    alu_a = rs_data;
    alu_b = imm_sign_ext;
end
```

最后在 `D_MEM` 中完成字对齐访存、计算 `target`（$5$ 位截断即自动实现 $\bmod\ 32$）并更新写回信号：

```verilog
`INSTR_LWDX: begin
    mem_addr = {alu_res_in[31:2], 2'b00};
    reg_addr = ((alu_res_in[6:2] ^ mem_data[4:0]) & 5'h1e) + rt;
    reg_wd = mem_data;
end
```

然后，如果你在场上这样提交一份代码，你会获得一个测试点 TLE 的结果。

如何加速呢？答案是需要减少阻塞。仔细观察，`0x1E` 其实就是 `0b11110`，分析发现，最后 `target` 的奇偶性一定是和 `idx` 相同的。因此在 ID 级只需要给同奇偶性位置加写入锁。

```verilog
`INSTR_LWDX: begin
    `REQUIRES_REG(rs, 1);
    for (i = rt & 1; i < 32; i = i + 2) `MODIFIES_REG(i, 2);
end
```

至此，恭喜你通关 P5。

## P6

P6 的主要内容是添加了乘除法模块 MDU 和 `hi`, `lo` 寄存器。和其它模块不同的是，乘除法模块运算是多周期的。

### 指令流水模型

我们先从宏观的视角上考虑一下流水线如何处理乘除法。一个比较好的设计是，乘除指令在发出的时候正常流水不阻塞，对乘除模块发送一个开始信号脉冲就离开，而需要使用到 `hi`, `lo` 的指令则阻塞等待乘除模块就绪。这种设计的好处是，MDU 只需要处理更简单的单周期脉冲，更方便实现新指令直接覆盖 MDU 状态的功能，以及不需要在 EX 阶段添加新的阻塞相关逻辑。阻塞部分，我们只需要从 MDU 中引出一个 `busy` 信号，连接到 ID 阶段，利用 `busy` 信号在 ID 阶段再写一个 `REQUIRES_HILO` 宏，就可以以几乎和之前一模一样的模式来处理所有阻塞了。

### MULDIV 模块

~~由于选手太几把菜了，~~ 计组实验并不要求实现真正的多周期迭代乘法器，你只需要使用 Verilog 的默认乘除运算符，然后模拟多周期延迟即可。

```verilog
`include "defines.vh"

module MDU(
    input clk,
    input reset,
    input start,
    input [3:0] op,
    input [31:0] a,
    input [31:0] b,
    output busy,
    output done,
    output reg [31:0] hi,
    output reg [31:0] lo
    );

    localparam MUL_LATENCY = 5;
    localparam DIV_LATENCY = 10;

    reg [4:0] time_remain;

    assign busy = (time_remain != 0) || start;
    assign done = (time_remain == 1);

    always @(posedge clk) begin
        if (reset) begin
            time_remain <= 0;
            hi <= 0;
            lo <= 0;
        end else if (start) begin
            case (op)
                `ALU_MUL: begin
                    {hi, lo} <= $signed(a) * $signed(b);
                    time_remain <= MUL_LATENCY;
                end
                `ALU_MULU: begin
                    {hi, lo} <= a * b;
                    time_remain <= MUL_LATENCY;
                end
                `ALU_DIV: begin
                    hi <= $signed(a) % $signed(b);
                    lo <= $signed(a) / $signed(b);
                    time_remain <= DIV_LATENCY;
                end
                `ALU_DIVU: begin
                    hi <= a % b;
                    lo <= a / b;
                    time_remain <= DIV_LATENCY;
                end
            endcase
        end else if (time_remain != 0) begin
            time_remain <= time_remain - 1;
        end
    end
endmodule
```

其中，`done` 信号表示“在下一个上升沿运算结果将会准备好”。这个在 EX 阶段会用到。

### EX 阶段的修改

在 EX 阶段，需要实例化 MDU，添加两个 `hi`, `lo` 寄存器，并同时实现 `mfhi`, `mflo`, `mthi`, `mtlo` 的逻辑。

修改部分如下：

```verilog
// 新增输出端口
output mdu_busy

// 新增内部信号
wire [31:0] mdu_lo;
wire [31:0] mdu_hi;
wire mdu_done;
reg mdu_start;
reg hi_we;
reg [31:0] hi_wd;
reg lo_we;
reg [31:0] lo_wd;
reg [31:0] hi;
reg [31:0] lo;

MDU mdu(
    .clk(clk),
    .reset(reset),
    .start(mdu_start),
    .op(alu_op),
    .a(alu_a),
    .b(alu_b),
    .busy(mdu_busy),
    .done(mdu_done),
    .lo(mdu_lo),
    .hi(mdu_hi)
);

// always @(*) 中新增默认值
mdu_start = 0;
hi_we = 0;
hi_wd = 0;
lo_we = 0;
lo_wd = 0;

// case (instr_id) 中新增
`INSTR_MULT: begin
    alu_op = `ALU_MUL;
    alu_a = rs_data;
    alu_b = rt_data;
    mdu_start = 1;
end
`INSTR_MULTU: begin
    alu_op = `ALU_MULU;
    alu_a = rs_data;
    alu_b = rt_data;
    mdu_start = 1;
end
`INSTR_DIV: begin
    alu_op = `ALU_DIV;
    alu_a = rs_data;
    alu_b = rt_data;
    mdu_start = 1;
end
`INSTR_DIVU: begin
    alu_op = `ALU_DIVU;
    alu_a = rs_data;
    alu_b = rt_data;
    mdu_start = 1;
end
`INSTR_MFHI: begin
    reg_addr = rd;
    reg_wd = hi;
end
`INSTR_MFLO: begin
    reg_addr = rd;
    reg_wd = lo;
end
`INSTR_MTHI: begin
    hi_we = 1;
    hi_wd = rs_data;
end
`INSTR_MTLO: begin
    lo_we = 1;
    lo_wd = rs_data;
end

// 新增 hi / lo 时序更新
always @(posedge clk) begin
    if (reset) begin
        hi <= 0;
        lo <= 0;
    end else if (mdu_done && !mdu_start) begin
        hi <= mdu_hi;
        lo <= mdu_lo;
    end else begin
        if (hi_we) hi <= hi_wd;
        if (lo_we) lo <= lo_wd;
    end
end
```

### ID 阶段的修改

在 ID 阶段，增加一个宏 `REQUIRES_HILO`。什么指令需要加这个锁呢？其实就是那四个人工读取写入 `hi`, `lo` 的指令。读取自然不必多说。而修改因为是修改 `hi`, `lo` 之一，如果不阻塞等待，之后 MDU 一次性写入 `hi`, `lo` 的时候就会把修改的内容覆盖。至于乘除法指令，则根本不用阻塞，可以直接发起一个新的乘除运算进程，直接覆盖掉（可能的）正在进行的运算。

修改部分如下：

```verilog
// 新增输入端口（顶层连接到 EX 级的 mdu_busy）
input hilo_busy

// 新增宏定义
`define REQUIRES_HILO stall = stall | hilo_busy

// case (funct) 中新增指令译码
6'b011000: instr_id = `INSTR_MULT;
6'b011001: instr_id = `INSTR_MULTU;
6'b011010: instr_id = `INSTR_DIV;
6'b011011: instr_id = `INSTR_DIVU;
6'b010000: instr_id = `INSTR_MFHI;
6'b010001: instr_id = `INSTR_MTHI;
6'b010010: instr_id = `INSTR_MFLO;
6'b010011: instr_id = `INSTR_MTLO;

// case (instr_id) 中新增
`INSTR_MULT: begin
    `REQUIRES_REG(rs, 1);
    `REQUIRES_REG(rt, 1);
end
`INSTR_MULTU: begin
    `REQUIRES_REG(rs, 1);
    `REQUIRES_REG(rt, 1);
end
`INSTR_DIV: begin
    `REQUIRES_REG(rs, 1);
    `REQUIRES_REG(rt, 1);
end
`INSTR_DIVU: begin
    `REQUIRES_REG(rs, 1);
    `REQUIRES_REG(rt, 1);
end
`INSTR_MFHI: begin
    `MODIFIES_REG(rd, 1);
    `REQUIRES_HILO;
end
`INSTR_MFLO: begin
    `MODIFIES_REG(rd, 1);
    `REQUIRES_HILO;
end
`INSTR_MTHI: begin
    `REQUIRES_REG(rs, 1);
    `REQUIRES_HILO;
end
`INSTR_MTLO: begin
    `REQUIRES_REG(rs, 1);
    `REQUIRES_HILO;
end
```

## P7

P7 是异常和中断处理，最烦的一集。P7 要实现的功能主要分为几个部分：系统桥、异常码流水、协处理器 CP0 实现、`eret` 指令。

### 系统桥与顶层封装

P7 引入了外部定时器 `TC0`, `TC1` 和外部中断，同时把原来的五级流水线包进了一个独立的 `CPU` 模块里。`CPU` 对外只暴露一组统一的访存接口 `cpu_data_*`，再由系统桥 `Bridge` 根据地址范围把读写请求分发给 DM、定时器或中断响应接口。

先在 `defines.vh` 里补上地址范围判断的宏：

```verilog
`define ADDR_IN_DM(a)    ((a) <= 32'h2fff)
`define ADDR_IN_TC0(a)   ((a) >= 32'h7f00 && (a) <= 32'h7f0b)
`define ADDR_IN_TC1(a)   ((a) >= 32'h7f10 && (a) <= 32'h7f1b)
`define ADDR_IN_INT(a)   ((a) >= 32'h7f20 && (a) <= 32'h7f23)
`define ADDR_IN_TC(a)    (`ADDR_IN_TC0(a) || `ADDR_IN_TC1(a))
`define ADDR_IN_COUNT(a) ((a) == 32'h7f08 || (a) == 32'h7f18)
```

`Bridge` 本身就是一段纯组合逻辑的地址译码：

```verilog
module Bridge(
    input [31:0] cpu_data_addr,
    input [31:0] cpu_data_wdata,
    input [3:0] cpu_data_byteen,
    output reg [31:0] cpu_data_rdata,

    output reg [31:0] m_data_addr,
    output reg [31:0] m_data_wdata,
    output reg [3:0] m_data_byteen,
    input [31:0] m_data_rdata,

    output reg [31:2] tc0_addr,
    output reg tc0_we,
    output reg [31:0] tc0_wdata,
    input [31:0] tc0_rdata,

    output reg [31:2] tc1_addr,
    output reg tc1_we,
    output reg [31:0] tc1_wdata,
    input [31:0] tc1_rdata,

    output reg [31:0] m_int_addr,
    output reg [3:0] m_int_byteen
    );

    always @(*) begin
        m_data_addr = cpu_data_addr;
        m_data_wdata = cpu_data_wdata;
        tc0_addr = cpu_data_addr[31:2];
        tc0_wdata = cpu_data_wdata;
        tc1_addr = cpu_data_addr[31:2];
        tc1_wdata = cpu_data_wdata;
        m_int_addr = cpu_data_addr;

        m_data_byteen = 0;
        tc0_we = 0;
        tc1_we = 0;
        m_int_byteen = 0;
        cpu_data_rdata = 0;

        if (cpu_data_addr >= 32'h00000000 && cpu_data_addr <= 32'h00002fff) begin
            m_data_byteen = cpu_data_byteen;
            cpu_data_rdata = m_data_rdata;
        end
        if (cpu_data_addr >= 32'h00007f00 && cpu_data_addr <= 32'h00007f0b) begin
            tc0_we = |cpu_data_byteen;
            cpu_data_rdata = tc0_rdata;
        end
        if (cpu_data_addr >= 32'h00007f10 && cpu_data_addr <= 32'h00007f1b) begin
            tc1_we = |cpu_data_byteen;
            cpu_data_rdata = tc1_rdata;
        end
        if (cpu_data_addr >= 32'h00007f20 && cpu_data_addr <= 32'h00007f23) begin
            m_int_byteen = cpu_data_byteen;
        end
    end
endmodule
```

顶层 `mips` 把 `CPU`、`TC0`、`TC1` 和 `Bridge` 拼起来，并把外部中断与两个定时器的中断信号合并为 6 位 `hw_int` 送入 `CPU`：

```verilog
module mips(
    input clk,
    input reset,
    input interrupt,
    output [31:0] macroscopic_pc,

    output [31:0] i_inst_addr,
    input [31:0] i_inst_rdata,

    output [31:0] m_data_addr,
    input [31:0] m_data_rdata,
    output [31:0] m_data_wdata,
    output [3:0] m_data_byteen,

    output [31:0] m_int_addr,
    output [3:0] m_int_byteen,

    output [31:0] m_inst_addr,

    output w_grf_we,
    output [4:0] w_grf_addr,
    output [31:0] w_grf_wdata,
    output [31:0] w_inst_addr
    );

    wire [31:0] cpu_data_addr, cpu_data_rdata, cpu_data_wdata;
    wire [3:0] cpu_data_byteen;
    wire [31:2] tc0_addr, tc1_addr;
    wire tc0_we, tc1_we;
    wire [31:0] tc0_rdata, tc0_wdata, tc1_rdata, tc1_wdata;
    wire tc0_irq, tc1_irq;
    wire [5:0] hw_int = {3'b000, interrupt, tc1_irq, tc0_irq};

    assign macroscopic_pc = m_inst_addr;

    CPU cpu(
        .clk(clk),
        .reset(reset),
        .hw_int(hw_int),
        .i_inst_addr(i_inst_addr),
        .i_inst_rdata(i_inst_rdata),
        .m_data_addr(cpu_data_addr),
        .m_data_rdata(cpu_data_rdata),
        .m_data_wdata(cpu_data_wdata),
        .m_data_byteen(cpu_data_byteen),
        .m_inst_addr(m_inst_addr),
        .w_grf_we(w_grf_we),
        .w_grf_addr(w_grf_addr),
        .w_grf_wdata(w_grf_wdata),
        .w_inst_addr(w_inst_addr)
    );
    TC tc0(
        .clk(clk),
        .reset(reset),
        .irq(tc0_irq),
        .addr(tc0_addr),
        .we(tc0_we),
        .rdata(tc0_rdata),
        .wdata(tc0_wdata)
    );
    TC tc1(
        .clk(clk),
        .reset(reset),
        .irq(tc1_irq),
        .addr(tc1_addr),
        .we(tc1_we),
        .rdata(tc1_rdata),
        .wdata(tc1_wdata)
    );
    Bridge bridge(
        .cpu_data_addr(cpu_data_addr),
        .cpu_data_wdata(cpu_data_wdata),
        .cpu_data_byteen(cpu_data_byteen),
        .cpu_data_rdata(cpu_data_rdata),
        .m_data_addr(m_data_addr),
        .m_data_wdata(m_data_wdata),
        .m_data_byteen(m_data_byteen),
        .m_data_rdata(m_data_rdata),
        .tc0_addr(tc0_addr),
        .tc0_we(tc0_we),
        .tc0_wdata(tc0_wdata),
        .tc0_rdata(tc0_rdata),
        .tc1_addr(tc1_addr),
        .tc1_we(tc1_we),
        .tc1_wdata(tc1_wdata),
        .tc1_rdata(tc1_rdata),
        .m_int_addr(m_int_addr),
        .m_int_byteen(m_int_byteen)
    );
endmodule
```

### 异常码流水

核心思路很简单：**异常跟着指令走**。给流水线增加两个随指令向后传递的信号：

- `exc_code[4:0]`：当前指令最早触发的异常码；
- `bd`：当前指令是否位于分支延迟槽内。

同时，只要前面流水级已经触发了异常，或者本周期全局异常请求 `req` 生效，当前流水级就直接把 `case` 的分支视作 `INSTR_NOP`：这样既不会覆盖更早的异常码，也不会误产生访存或写寄存器的副作用。改法很简单，直接将 `case (instr_id)` 改为 ``case ((req || exc_code_in != `EXC_NONE) ? `INSTR_NOP : instr_id)`` 即可

先在 `defines.vh` 中补充异常码和 P7 新增指令编码：

```verilog
`define INSTR_MFC0    8'h1D
`define INSTR_MTC0    8'h1E
`define INSTR_ERET    8'h1F
`define INSTR_SYSCALL 8'h20
`define INSTR_RI      8'hFF

`define EXC_NONE    5'd0
`define EXC_ADEL    5'd4
`define EXC_ADES    5'd5
`define EXC_SYSCALL 5'd8
`define EXC_RI      5'd10
`define EXC_OV      5'd12
```

各流水级需要增加的异常处理逻辑如下：

- **IF 级**：`IFU` 收到 `req` 时将 `pc` 跳转到异常入口 `32'h00004180`；检查取指地址是否未字对齐或越界，是则清零 `instr_out` 并打上 `EXC_ADEL`；`reset || req` 时清空 IF/ID 流水寄存器。
- **ID 级**：`instr_id` 的默认值从 `INSTR_NOP` 改为 `INSTR_RI`，命中则置 `exc_code = EXC_RI`；`INSTR_SYSCALL` 置 `exc_code = EXC_SYSCALL`；遇到分支或跳转指令时置 `is_branch = 1`，连回 IF 级的 `bd_in` 用于标记紧随其后的延迟槽指令。
- **EX 级**：为 `ALU` 增加 `overflow` 输出，在 `add`、`sub`、`addi` 中溢出时置 `EXC_OV`，在 `lw`, `lh`, `lb` 与 `sw`, `sh`, `sb` 地址计算溢出时分别置 `EXC_ADEL` 和 `EXC_ADES`；`reset || req` 时清空 EX/MEM 流水寄存器。
- **MEM 级**：检查访存地址的对齐性与合法性，非法时分别置 `EXC_ADEL` 或 `EXC_ADES`；并在组合逻辑末尾加上 `if (req || reset) m_data_byteen = 0;`，确保触发异常或中断的指令不会真正写入内存。

```verilog
// MEM 级地址合法性检查宏
`define ADDR_VALID(is_word, is_store) \
    (`ADDR_IN_DM(m_data_addr) || `ADDR_IN_INT(m_data_addr) || \
    (`ADDR_IN_TC(m_data_addr) && (is_word) && !((is_store) && `ADDR_IN_COUNT(m_data_addr))))
```

```verilog
// EX 级 ALU 溢出判断示例
`ALU_ADD: begin
    res = a + b;
    overflow = (a[31] == b[31] && res[31] != a[31]);
end
`ALU_SUB: begin
    res = a - b;
    overflow = (a[31] != b[31] && res[31] != a[31]);
end
```

### 协处理器 CP0 实现

CP0 放在 MEM 级，这样它拿到的永远是最老的、即将提交的指令的 `pc`、`bd` 和 `exc_code`，同时整个流水线只需要一个统一的 `req` 信号来决定是否进入异常/中断处理程序。

P7 中，只主要维护三个寄存器：$\mathrm{SR}$（$12$ 号）、$\mathrm{CAUSE}$（$13$ 号）、$\mathrm{EPC}$（$14$ 号）。其中中断与异常请求的条件为：

```verilog
wire int_req = regs[SR][0] && |(regs[SR][15:10] & hw_int);
assign req   = !reset && !regs[SR][1] && (int_req || exc_code != `EXC_NONE);
```

这个很好理解，`int_req` 就是来自外部的中断信号经过掩码后的值，然后如果有外部中断或内部异常，并且当前不属于内核态，那么就会将 `req` 拉高。

完整实现如下：

```verilog
`include "defines.vh"

module CP0(
    input clk,
    input reset,
    input we,
    input [4:0] addr,
    input [31:0] wd,
    input [31:0] pc,
    input bd,
    input [4:0] exc_code,
    input [5:0] hw_int,
    input exl_clr,

    output [31:0] data,
    output [31:0] epc,
    output req
    );

    localparam SR = 5'd12;
    localparam CAUSE = 5'd13;
    localparam EPC = 5'd14;

    reg [31:0] regs[0:31];
    reg [31:0] write_mask;
    integer i;

    wire int_req = regs[SR][0] && |(regs[SR][15:10] & hw_int);
    assign data  = regs[addr];
    assign epc   = regs[EPC];
    assign req   = !reset && !regs[SR][1] && (int_req || exc_code != `EXC_NONE);

    always @(*) begin
        case (addr)
            SR:      write_mask = 32'h0000FC03;
            EPC:     write_mask = 32'hFFFFFFFF;
            default: write_mask = 0;
        endcase
    end

    always @(posedge clk) begin
        if (reset) begin
            for (i = 0; i < 32; i = i + 1) regs[i] <= 0;
        end else begin
            regs[CAUSE][15:10] <= hw_int;
            if (req) begin
                regs[SR][1] <= 1;
                regs[CAUSE][31] <= bd;
                regs[CAUSE][6:2] <= int_req ? 5'd0 : exc_code;
                regs[EPC] <= bd ? pc - 4 : pc;
            end else if (exl_clr) begin
                regs[SR][1] <= 0;
            end else if (we) begin
                regs[addr] <= (regs[addr] & ~write_mask) | (wd & write_mask);
            end
        end
    end
endmodule
```

### `mfc0`、`mtc0` 与 `eret` 指令

为了复用 ID 级现成的 `tnew` 计数器机制，不需要再为 CP0 另写一套冒险判断，只需要把 `tnew`、`tnew_nxt` 的数组范围从 `0:31` 扩到 `0:63`，用 `32 + r` 表示 CP0 的 `r` 号寄存器，再补两个宏即可：

```verilog
`define REQUIRES_CP0(r, k) stall = stall | (tnew[32 + (r)] > (k))
`define MODIFIES_CP0(r, k) tnew_nxt[32 + (r)] = (k)
```

- `mfc0` 和 `mtc0`：在 MEM 级读写 CP0 寄存器；在 ID 级分别通过 `REQUIRES_CP0`、`MODIFIES_CP0` 声明依赖即可。
- `eret`：在 ID 级等待 $\mathrm{EPC}$ 就绪，同时给 $\mathrm{SR}$ 加写锁，然后把 `pc` 跳转到 `epc_in`，并拉高 `flush_ds` 清空已经被取进延迟槽的指令；在 MEM 级拉高 `exl_clr` 清除 $\mathrm{SR.EXL}$。

ID 级修改部分如下：

```verilog
// case (opcode) 中新增 6'b010000（COP0）译码
6'b010000: begin
    if (rs == 5'b00000 && instr[10:0] == 0)
        instr_id = `INSTR_MFC0;
    else if (rs == 5'b00100 && instr[10:0] == 0)
        instr_id = `INSTR_MTC0;
    else if (instr == 32'h42000018)
        instr_id = `INSTR_ERET;
end

// case (instr_id) 中新增
`INSTR_MFC0: begin
    `REQUIRES_CP0(rd, 2);
    `MODIFIES_REG(rt, 2);
end
`INSTR_MTC0: begin
    `REQUIRES_REG(rt, 2);
    `MODIFIES_CP0(rd, 2);
end
`INSTR_ERET: begin
    `REQUIRES_CP0(14, 0);
    `MODIFIES_CP0(12, 2);
    pc_we = 1;
    pc_wd = epc_in;
    flush_ds = 1;
end
```

MEM 级修改部分如下：

```verilog
`INSTR_MFC0: begin
    cp0_addr = rd;
    reg_addr = rt;
    reg_wd = cp0_data;
end
`INSTR_MTC0: begin
    cp0_we = 1;
    cp0_addr = rd;
    cp0_wd = rt_data;
end
`INSTR_ERET: begin
    exl_clr = 1;
end
```

最后，`eret` 和 `beq`, `jal`, `jr` 有一个关键区别：**`eret` 没有延迟槽**。当 `eret` 来到 ID 级时，紧跟在它后面的指令已经在 IF 级被取出来、正准备在下一个上升沿写入 `IF/ID` 流水寄存器了。因此，P7 还需要新增一个由 `B_ID` 输出、连回 `A_IF` 输入的控制信号 `flush_ds`：拉高时，让 IF 级在下一个上升沿把指令冲刷成空泡。

在 IF 级的 `always @(posedge clk)` 中，处理 `flush_ds` 时还要注意两个细节：

```verilog
if (flush_ds) begin
    instr_out <= 0;
    pc_out <= pc_we ? pc_wd : pc;
    exc_code_out <= `EXC_NONE;
    bd_out <= pc_we ? 0 : bd_in;
end
```

- `pc_out <= pc_we ? pc_wd : pc;`：因为 `eret` 同时拉高了 `pc_we = 1`，这里要把 IF/ID 的 `pc_out` 设为跳转目标 `pc_wd` 而不是当前取指的旧 `pc`。这样即使下一拍紧接着发生外部中断，保存下来的 $\text{EPC}$ 也是正确的返回地址。
- `bd_out <= pc_we ? 0 : bd_in;`：`eret` 不会把后面的指令放进延迟槽，因此将 `bd_out` 清零。

至此，恭喜你完整通关计组实验。如果你真的理解的本文，~~并且助教出题数据没有出锅~~，你应该同时也能完成计组理论值成就：即从来没有挂 P，每个 P 都是满分，并且都能卡在 $1\,\mathrm{h}$ 的最早离场时间离场。

## 后记

啊……后记应该讲点什么呢？不如来说点 fun fact 吧。

- 笔者十分邪恶，将更新时间控制在了：P3 恰好位于软院 P3 上机之前，P7 恰好位于计院最后一周上机之后。
- 其实笔者并没有严格达成计组理论值。在 P2 的时候调试 MIPS 一直卡到了 $90\,\mathrm{min}$ 才离场，在 P7 的时候因为一系列 sb 错误和（主要是）助教数据出锅，几乎快 $2\,\mathrm{h}$ 的时候才放弃治疗遗憾离场。（虽然最后数据修了也把我的实验满分还回来了的说）
- P6、P7 其实是在最后一周上机结束后紧急追更的，因为笔者忙着 BCPC 的筹备工作，忘了连载这事儿了。
- 你应该发现，最难的 P6、P7 反而讲的比前面都要简略、快速。其实这是合理的：在实验的早期，我们花了大部分篇幅建立了我们的方法论，因此在之后的迭代升级中，反而更加顺利，只需要做一些增量工作即可，完全不需要推翻重来什么的，那自然可说的就少了。
- 软院好像上机要用 Logisim 写 cache，但是笔者好像不怎么会用 Logisim 写 cache。所以至于 21 的同学，我祝他们一切顺利。
- 喵喵喵。
- 之后可能还会有 OS 轮椅教程喵（？）
