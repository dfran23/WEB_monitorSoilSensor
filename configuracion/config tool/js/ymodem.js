// 状态
const YmodemState = Object.freeze({
    None: 0,                    //未要求进行升级
    Wait: 1,                    //等待设备
    Ready: 2,                   //已经启动升级，等待C
    FirstPkgSent: 3,            //第一包发出
    FileSending: 4,             //发送文件中
    EOT1: 5,                    //等待EOT1结果
    EOT2: 6,                    //等待EOT2结果
    End: 7,                     //等待发送SOH 00 FF NUL[128] CRC CRC的结果
    FileSendOk: 8,              //文件全部发送完成
    Failed: 9,                  //升级失败
    StateDesc: ["未进行升级", "等待升级中", "等待设备接收数据", "第一包发出", "发送文件中", "数据发送完成", "发送EOT", "发送结束包", "升级完成", "升级失败"],
});

//控制信号
const YmodemCtrlSignal = Object.freeze({
    SOH: 1, //表示本数据帧有128字节
    STX: 2, //表示本数据帧有1024字节
    EOT: 4, //结束传输
    ACK: 6, //正常确认
    NAK: 21,//不正常确认
    C: 67,  //字母C
    c: 99   //字母c
})

class Ymodem {
    constructor(sendBytes, msgCallback) {
        this.filName = null; //要升级的文件名
        this.filePkg = []; //文件内容数据包
        this.fileSize = 0; //要升级的文件大小
        this.pkgIndex = 0; //发送的包序号
        this.state = YmodemState.None; //当前状态
        this.stateDesc = YmodemState.StateDesc[this.state]; //状态描述
        this.waitAckTimer = null; //等待响应定时器
        this.lastOperateOk = false; //上次操作完成
        this.operateTimeout = 3000; //操作超时ms
        this.progress = 0;//进度
        this.waitAck = false;//等待ACK确认
        this.ackError = 0;   //错误响应次数

        this.sendBytes = sendBytes; //发送数据的方法
        this.msgCallback = msgCallback; //消息回调
        this.errorCount = 0;
    }

    /// <summary>
    /// CRC16计算，只会计算数据部分，并且替换最后2字节
    /// </summary>
    /// <param name="uint8Array">Ymodem数据帧</param>
    /// <returns></returns>
    frameCRC16(uint8Array) {
        let len = uint8Array.length;
        if (len > 0) {
            let crc = 0x0000;
            //头部前3字节和crc本身不需要计算
            for (let i = 3; i < len - 2; i++) {
                crc = (crc ^ (uint8Array[i] << 8));
                for (let j = 0; j < 8; j++) {
                    crc = (crc & 0x8000) != 0 ? ((crc << 1) ^ 0x1021) : (crc << 1);
                }
                // console.log(`crc${i}:${crc & 0xFFFF}`);
            }
            let hi = ((crc & 0xFF00) >> 8);  //高位置
            let lo = (crc & 0x00FF);         //低位置
            uint8Array[len - 1] = lo;
            uint8Array[len - 2] = hi;
            return uint8Array;
        }
        return new Uint8Array([0, 0]);
    }
    // 构造第1个包
    CreateFirstPkg(filename, filesize) {
        let i = 0;
        // 第一包的数据缓冲区
        let pkg = new Uint8Array(133);
        // 
        let tmpArray = new TextEncoder('utf-8').encode(filename);
        // 协议: SOH+包序号+包序号取反+文件名+\0+文件长度+\0
        // 第一包中的数据部分是128字节
        pkg[i++] = YmodemCtrlSignal.SOH; //第1包数据标识
        // 包序号
        pkg[i++] = 0; //就是最开始的包
        // 包序号取反
        pkg[i++] = 0xFF; //0取反的值
        // 文件名
        for (let j = 0; j < tmpArray.length; j++) {
            pkg[i++] = tmpArray[j];
        }
        pkg[i++] = 0;//名称结束
        //长度
        tmpArray = new TextEncoder('utf-8').encode(filesize.toString(16))
        for (let j = 0; j < tmpArray.length; j++) {
            pkg[i++] = tmpArray[j];
        }
        pkg[i++] = 0;//长度结束
        return this.frameCRC16(pkg);
    }
    // 最后1个包的数据(固定内容)
    GetLastPkg() {
        let i = 0;
        // 数据缓冲区
        let pkg = new Uint8Array(133);
        // 协议: SOH+包序号+包序号取反+...+\0
        // 数据部分是128字节
        pkg[i++] = YmodemCtrlSignal.SOH; //第1包数据标识
        // 包序号
        pkg[i++] = 0; //就是最开始的包
        // 包序号取反
        pkg[i++] = 0xFF; //0取反的值
        // 数据部分全是0
        for (let j = 0; j < 128; j++) {
            pkg[i++] = 0;
        }
        return this.frameCRC16(pkg);
    }

    // 是否是响应数据
    isResponseData(data) {
        if (data != undefined && (data instanceof Uint8Array) && data.length > 0) {
            if (data[0] == YmodemCtrlSignal.C || data[0] == YmodemCtrlSignal.c || data[0] == YmodemCtrlSignal.ACK || data[0] == YmodemCtrlSignal.NAK) {
                return true;
            }
        }
        return false;
    }
    // 是否正在升级中
    isWorking() {
        return YmodemState.None < this.state && this.state < YmodemState.FileSendOk;
    }
    CreateFilePkg(uint8Array) {
        let pkg = [];
        const chunkSize = 1024;
        pkg.push(this.CreateFirstPkg(this.filName, this.fileSize));
        for (let i = 0; i < uint8Array.length; i += chunkSize) {
            let index = 0;
            const data = new Uint8Array(chunkSize + 5);//STX*1,pkgIndex*1,~pkgIndex*1,chunk*1024,crc*2
            data[index++] = YmodemCtrlSignal.STX;
            data[index++] = (i / chunkSize) + 1; //包序号
            data[index++] = ~data[1];
            const chunk = uint8Array.subarray(i, Math.min(i + chunkSize, uint8Array.length));
            for (let j = 0; j < chunkSize; j++) {
                data[index++] = chunk[j];
            }
            pkg.push(this.frameCRC16(data));
        }
        return pkg;
    }

    ChangeState(state) {
        if (this.state != state) {
            this.state = state;
            if (state < YmodemState.StateDesc.length) {
                this.stateDesc = YmodemState.StateDesc[state];
            }
        }
    }

    // 加载要发送的文件
    LoadFile(fileName, data) {
        this.filName = fileName;
        this.fileSize = data.length;
        if (data) {
            this.filePkg = this.CreateFilePkg(data);
        }
    }

    // 启动升级功能
    Start() {
        this.progress = 0;
        this.pkgIndex = 0;
        if (this.filName && this.filePkg) {
            this.ChangeState(YmodemState.Wait);
            return true;
        }
        return false;
    }

    //停止升级
    Stop(state) {
        this.waitAck = false;
        this.pkgIndex = 0;
        this.ackError = 0;
        if (state != undefined) {
            this.ChangeState(state);
        }
        if (state == YmodemState.None) {
            this.progress = 0;
        }
    }
    // 处理接收到的数据
    recvData(data) {
        if (data.length > 1)
            this.msgCallback({ type: "log", data: new TextDecoder('gbk').decode(data) });
        let sent = false;
        // 避免粘包
        if (this.state < YmodemState.FirstPkgSent && data[data.length - 1] == YmodemCtrlSignal.C) {
            data[0] = YmodemCtrlSignal.C;
        }
        switch (this.state) {
            case YmodemState.Ready:
                // 主机准备好接收文件
                if (data[0] == YmodemCtrlSignal.C || data[0] == YmodemCtrlSignal.c) {
                    let pkg = this.filePkg[0];
                    this.sendBytes(pkg);
                    sent = true;
                    this.ChangeState(YmodemState.FirstPkgSent);
                    this.msgCallback({ type: "log", data: "Ymodem first pkg sent" });
                }
                else {
                    this.msgCallback({ type: "log", data: `Unkown ${data.length} data:` + new TextDecoder('gbk').decode(data) });
                    if (this.errorCount < 5) {
                        this.errorCount++;
                    }
                    else {
                        this.ChangeState(YmodemState.None);
                        this.errorCount = 0;
                        this.msgCallback({ type: "log", data: `Ymodem error stop` });
                    }
                }
                break;
            case YmodemState.FirstPkgSent:
                if (data[0] == YmodemCtrlSignal.ACK) {
                    clearTimeout(this.waitAckTimer);
                    this.pkgIndex = 1;
                    this.msgCallback({ type: "log", data: `Ymodem ACK, send file content:${this.pkgIndex}` });
                    this.ChangeState(YmodemState.FileSending);
                    this.sendBytes(this.filePkg[this.pkgIndex++]);
                    sent = true;
                }
                else if (data[0] == YmodemCtrlSignal.NAK) {
                    clearTimeout(this.waitAckTimer);
                    // 第一包就错误，直接终止，逻辑简单
                    this.Stop(YmodemState.Failed);
                    this.msgCallback({ type: "log", data: `Ymodem error stop at send content` });
                }
                break;
            case YmodemState.FileSending:
                if (data[0] == YmodemCtrlSignal.ACK) {
                    clearTimeout(this.waitAckTimer);
                    if (this.pkgIndex == this.filePkg.length) {
                        this.ChangeState(YmodemState.EOT1);
                        this.progress = 100;
                        this.sendBytes(new Uint8Array([YmodemCtrlSignal.EOT]));//结束
                        sent = true;
                        return;
                    }
                    // this.msgCallback({ type: "log", data: `Ymodem ACK, send file content:${this.pkgIndex}` });
                    this.sendBytes(this.filePkg[this.pkgIndex++]);
                    sent = true;
                }
                else if (data[0] == YmodemCtrlSignal.NAK) // 检验不对
                {
                    clearTimeout(this.waitAckTimer);
                    if (this.pkgIndex > 1) {
                        this.pkgIndex--;//退回去再次发送
                        this.sendBytes(this.filePkg[this.pkgIndex++]);
                        sent = true;
                    }
                }
                // else if (data[0] == YmodemCtrlSignal.EOT) {
                //     clearTimeout(this.waitAckTimer);
                //     this.Stop(YmodemState.FileSendOk);
                // }
                break;
            case YmodemState.EOT1:
                if (data[0] == YmodemCtrlSignal.NAK || data[0] == YmodemCtrlSignal.ACK) { //第1次EOT是收到NAK
                    clearTimeout(this.waitAckTimer);
                    this.ChangeState(YmodemState.EOT2);
                    this.sendBytes(new Uint8Array([YmodemCtrlSignal.EOT]));//结束
                    sent = true;
                }
                break;
            case YmodemState.EOT2:
                clearTimeout(this.waitAckTimer);
                if (data[0] == YmodemCtrlSignal.ACK) {
                    this.ChangeState(YmodemState.End);
                    this.sendBytes(this.GetLastPkg());//最后1包
                    sent = true;
                } else {
                    this.sendBytes(new Uint8Array([YmodemCtrlSignal.EOT]));//结束
                    sent = true;
                }
                break;
            case YmodemState.End:
                if (data[0] == YmodemCtrlSignal.ACK) {
                    clearTimeout(this.waitAckTimer);
                    // 已经完成，不需要操作了
                    this.ChangeState(YmodemState.FileSendOk);
                    this.msgCallback({ type: "log", data: "Updgrade completed." });
                }
                break;
            default:
                this.Stop(YmodemState.Failed);
                this.msgCallback({ type: "error", data: "Ymodem unkown state" });
                return;
        }
        if (sent) {
            this.progress = parseInt(this.pkgIndex / this.filePkg.length * 100);
            // 发送超时逻辑
            this.waitAckTimer = setTimeout(() => {
                this.msgCallback({ type: "error", data: "Ymodem response timeout" });
                this.Stop(YmodemState.Failed);
            }, this.pkgIndex == 0 ? 15000 : 4000);//第1包会擦除flash时间长
        }
    }
}
