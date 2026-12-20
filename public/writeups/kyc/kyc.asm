
kyc:	file format elf64-x86-64

Disassembly of section .init:

0000000000001000 <_init>:
    1000:      	sub	rsp, 0x8
    1004:      	mov	rax, qword ptr [rip + 0x2fc5] # 0x3fd0 <system@GLIBC_2.2.5+0x3fd0>
    100b:      	test	rax, rax
    100e:      	je	0x1012 <_init+0x12>
    1010:      	call	rax
    1012:      	add	rsp, 0x8
    1016:      	ret

Disassembly of section .plt:

0000000000001020 <.plt>:
    1020:      	push	qword ptr [rip + 0x2fca] # 0x3ff0 <_GLOBAL_OFFSET_TABLE_+0x8>
    1026:      	jmp	qword ptr [rip + 0x2fcc] # 0x3ff8 <_GLOBAL_OFFSET_TABLE_+0x10>
    102c:      	nop	dword ptr [rax]

0000000000001030 <puts@plt>:
    1030:      	jmp	qword ptr [rip + 0x2fca] # 0x4000 <_GLOBAL_OFFSET_TABLE_+0x18>
    1036:      	push	0x0
    103b:      	jmp	0x1020 <.plt>

0000000000001040 <__stack_chk_fail@plt>:
    1040:      	jmp	qword ptr [rip + 0x2fc2] # 0x4008 <_GLOBAL_OFFSET_TABLE_+0x20>
    1046:      	push	0x1
    104b:      	jmp	0x1020 <.plt>

0000000000001050 <system@plt>:
    1050:      	jmp	qword ptr [rip + 0x2fba] # 0x4010 <_GLOBAL_OFFSET_TABLE_+0x28>
    1056:      	push	0x2
    105b:      	jmp	0x1020 <.plt>

0000000000001060 <printf@plt>:
    1060:      	jmp	qword ptr [rip + 0x2fb2] # 0x4018 <_GLOBAL_OFFSET_TABLE_+0x30>
    1066:      	push	0x3
    106b:      	jmp	0x1020 <.plt>

0000000000001070 <fgets@plt>:
    1070:      	jmp	qword ptr [rip + 0x2faa] # 0x4020 <_GLOBAL_OFFSET_TABLE_+0x38>
    1076:      	push	0x4
    107b:      	jmp	0x1020 <.plt>

0000000000001080 <setvbuf@plt>:
    1080:      	jmp	qword ptr [rip + 0x2fa2] # 0x4028 <_GLOBAL_OFFSET_TABLE_+0x40>
    1086:      	push	0x5
    108b:      	jmp	0x1020 <.plt>

0000000000001090 <atoi@plt>:
    1090:      	jmp	qword ptr [rip + 0x2f9a] # 0x4030 <_GLOBAL_OFFSET_TABLE_+0x48>
    1096:      	push	0x6
    109b:      	jmp	0x1020 <.plt>

Disassembly of section .plt.got:

00000000000010a0 <__cxa_finalize@plt>:
    10a0:      	jmp	qword ptr [rip + 0x2f3a] # 0x3fe0 <system@GLIBC_2.2.5+0x3fe0>
    10a6:      	nop

Disassembly of section .text:

00000000000010b0 <_start>:
    10b0:      	xor	ebp, ebp
    10b2:      	mov	r9, rdx
    10b5:      	pop	rsi
    10b6:      	mov	rdx, rsp
    10b9:      	and	rsp, -0x10
    10bd:      	push	rax
    10be:      	push	rsp
    10bf:      	xor	r8d, r8d
    10c2:      	xor	ecx, ecx
    10c4:      	lea	rdi, [rip + 0x244]      # 0x130f <main>
    10cb:      	call	qword ptr [rip + 0x2eef] # 0x3fc0 <system@GLIBC_2.2.5+0x3fc0>
    10d1:      	hlt
    10d2:      	nop	word ptr cs:[rax + rax]
    10dc:      	nop	dword ptr [rax]

00000000000010e0 <deregister_tm_clones>:
    10e0:      	lea	rdi, [rip + 0x2f61]     # 0x4048 <_edata>
    10e7:      	lea	rax, [rip + 0x2f5a]     # 0x4048 <_edata>
    10ee:      	cmp	rax, rdi
    10f1:      	je	0x1108 <deregister_tm_clones+0x28>
    10f3:      	mov	rax, qword ptr [rip + 0x2ece] # 0x3fc8 <system@GLIBC_2.2.5+0x3fc8>
    10fa:      	test	rax, rax
    10fd:      	je	0x1108 <deregister_tm_clones+0x28>
    10ff:      	jmp	rax
    1101:      	nop	dword ptr [rax]
    1108:      	ret
    1109:      	nop	dword ptr [rax]

0000000000001110 <register_tm_clones>:
    1110:      	lea	rdi, [rip + 0x2f31]     # 0x4048 <_edata>
    1117:      	lea	rsi, [rip + 0x2f2a]     # 0x4048 <_edata>
    111e:      	sub	rsi, rdi
    1121:      	mov	rax, rsi
    1124:      	shr	rsi, 0x3f
    1128:      	sar	rax, 0x3
    112c:      	add	rsi, rax
    112f:      	sar	rsi
    1132:      	je	0x1148 <register_tm_clones+0x38>
    1134:      	mov	rax, qword ptr [rip + 0x2e9d] # 0x3fd8 <system@GLIBC_2.2.5+0x3fd8>
    113b:      	test	rax, rax
    113e:      	je	0x1148 <register_tm_clones+0x38>
    1140:      	jmp	rax
    1142:      	nop	word ptr [rax + rax]
    1148:      	ret
    1149:      	nop	dword ptr [rax]

0000000000001150 <__do_global_dtors_aux>:
    1150:      	endbr64
    1154:      	cmp	byte ptr [rip + 0x2f2d], 0x0 # 0x4088 <completed.0>
    115b:      	jne	0x1188 <__do_global_dtors_aux+0x38>
    115d:      	push	rbp
    115e:      	cmp	qword ptr [rip + 0x2e7a], 0x0 # 0x3fe0 <system@GLIBC_2.2.5+0x3fe0>
    1166:      	mov	rbp, rsp
    1169:      	je	0x1177 <__do_global_dtors_aux+0x27>
    116b:      	mov	rdi, qword ptr [rip + 0x2ece] # 0x4040 <__dso_handle>
    1172:      	call	0x10a0 <__cxa_finalize@plt>
    1177:      	call	0x10e0 <deregister_tm_clones>
    117c:      	mov	byte ptr [rip + 0x2f05], 0x1 # 0x4088 <completed.0>
    1183:      	pop	rbp
    1184:      	ret
    1185:      	nop	dword ptr [rax]
    1188:      	ret
    1189:      	nop	dword ptr [rax]

0000000000001190 <frame_dummy>:
    1190:      	endbr64
    1194:      	jmp	0x1110 <register_tm_clones>

0000000000001199 <setup>:
    1199:      	push	rbp
    119a:      	mov	rbp, rsp
    119d:      	mov	rax, qword ptr [rip + 0x2ecc] # 0x4070 <stdin@GLIBC_2.2.5>
    11a4:      	mov	ecx, 0x0
    11a9:      	mov	edx, 0x2
    11ae:      	mov	esi, 0x0
    11b3:      	mov	rdi, rax
    11b6:      	call	0x1080 <setvbuf@plt>
    11bb:      	mov	rax, qword ptr [rip + 0x2e9e] # 0x4060 <stdout@GLIBC_2.2.5>
    11c2:      	mov	ecx, 0x0
    11c7:      	mov	edx, 0x2
    11cc:      	mov	esi, 0x0
    11d1:      	mov	rdi, rax
    11d4:      	call	0x1080 <setvbuf@plt>
    11d9:      	mov	rax, qword ptr [rip + 0x2ea0] # 0x4080 <stderr@GLIBC_2.2.5>
    11e0:      	mov	ecx, 0x0
    11e5:      	mov	edx, 0x2
    11ea:      	mov	esi, 0x0
    11ef:      	mov	rdi, rax
    11f2:      	call	0x1080 <setvbuf@plt>
    11f7:      	nop
    11f8:      	pop	rbp
    11f9:      	ret

00000000000011fa <win>:
    11fa:      	push	rbp
    11fb:      	mov	rbp, rsp
    11fe:      	lea	rax, [rip + 0xe03]      # 0x2008 <_IO_stdin_used+0x8>
    1205:      	mov	rdi, rax
    1208:      	call	0x1050 <system@plt>
    120d:      	nop
    120e:      	pop	rbp
    120f:      	ret

0000000000001210 <kyc>:
    1210:      	push	rbp
    1211:      	mov	rbp, rsp
    1214:      	sub	rsp, 0x70
    1218:      	mov	rax, qword ptr fs:[0x28]
    1221:      	mov	qword ptr [rbp - 0x8], rax
    1225:      	xor	eax, eax
    1227:      	lea	rax, [rip + 0xde2]      # 0x2010 <_IO_stdin_used+0x10>
    122e:      	mov	rdi, rax
    1231:      	call	0x1030 <puts@plt>
    1236:      	lea	rax, [rip + 0xe4b]      # 0x2088 <_IO_stdin_used+0x88>
    123d:      	mov	rdi, rax
    1240:      	call	0x1030 <puts@plt>
    1245:      	mov	rdx, qword ptr [rip + 0x2e24] # 0x4070 <stdin@GLIBC_2.2.5>
    124c:      	lea	rax, [rbp - 0x70]
    1250:      	mov	esi, 0x80
    1255:      	mov	rdi, rax
    1258:      	call	0x1070 <fgets@plt>
    125d:      	lea	rax, [rip + 0xe49]      # 0x20ad <_IO_stdin_used+0xad>
    1264:      	mov	rdi, rax
    1267:      	mov	eax, 0x0
    126c:      	call	0x1060 <printf@plt>
    1271:      	lea	rax, [rbp - 0x70]
    1275:      	mov	rdi, rax
    1278:      	mov	eax, 0x0
    127d:      	call	0x1060 <printf@plt>
    1282:      	lea	rax, [rip + 0xe2f]      # 0x20b8 <_IO_stdin_used+0xb8>
    1289:      	mov	rdi, rax
    128c:      	call	0x1030 <puts@plt>
    1291:      	lea	rax, [rip + 0xe28]      # 0x20c0 <_IO_stdin_used+0xc0>
    1298:      	mov	rdi, rax
    129b:      	mov	eax, 0x0
    12a0:      	call	0x1060 <printf@plt>
    12a5:      	mov	rdx, qword ptr [rip + 0x2dc4] # 0x4070 <stdin@GLIBC_2.2.5>
    12ac:      	lea	rax, [rbp - 0x70]
    12b0:      	mov	esi, 0x80
    12b5:      	mov	rdi, rax
    12b8:      	call	0x1070 <fgets@plt>
    12bd:      	lea	rax, [rbp - 0x70]
    12c1:      	mov	rdi, rax
    12c4:      	call	0x1090 <atoi@plt>
    12c9:      	cmp	eax, 0x11
    12cc:      	jg	0x12e4 <kyc+0xd4>
    12ce:      	lea	rax, [rip + 0xe73]      # 0x2148 <_IO_stdin_used+0x148>
    12d5:      	mov	rdi, rax
    12d8:      	mov	eax, 0x0
    12dd:      	call	0x1060 <printf@plt>
    12e2:      	jmp	0x12f8 <kyc+0xe8>
    12e4:      	lea	rax, [rip + 0xe87]      # 0x2172 <_IO_stdin_used+0x172>
    12eb:      	mov	rdi, rax
    12ee:      	mov	eax, 0x0
    12f3:      	call	0x1060 <printf@plt>
    12f8:      	nop
    12f9:      	mov	rax, qword ptr [rbp - 0x8]
    12fd:      	sub	rax, qword ptr fs:[0x28]
    1306:      	je	0x130d <kyc+0xfd>
    1308:      	call	0x1040 <__stack_chk_fail@plt>
    130d:      	leave
    130e:      	ret

000000000000130f <main>:
    130f:      	push	rbp
    1310:      	mov	rbp, rsp
    1313:      	mov	eax, 0x0
    1318:      	call	0x1199 <setup>
    131d:      	mov	eax, 0x0
    1322:      	call	0x1210 <kyc>
    1327:      	mov	eax, 0x0
    132c:      	pop	rbp
    132d:      	ret

Disassembly of section .fini:

0000000000001330 <_fini>:
    1330:      	sub	rsp, 0x8
    1334:      	add	rsp, 0x8
    1338:      	ret
