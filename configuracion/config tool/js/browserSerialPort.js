//use js lanugage,only output code:create a class include var and function
class BrowserSerialPort {
    constructor(bps, dataCallback) {
        this.bps = bps;//9600
        this.parity = "none"; //none
        this.databits = 8; //8
        this.stopbits = 1; //1
        this.flowControl = "none";
        this.dataCallback = dataCallback;
        this.isOpen = false;
        // 方法可以赋值给变量调用
        this.sendBytes = this.sendBytes.bind(this);
        this.sendData = this.sendData.bind(this);

        this.port = null;
        // 如果是接收字符串数据，转码
        // this.readableStreamClosed = null;
        // 
        this.portReader = null;
        this.portWriter = null;
        if (!("serial" in navigator)) {
            alert("Your browser does not support this serial API.");
        }
        // 监听设备连接
        navigator.serial.addEventListener("connect", (event) => {
            // console.log(event);
        });
        // 监听设备断开
        navigator.serial.addEventListener("disconnect", (event) => {
            // console.log(event);
        });
        // 返回一个数组，里面是之前访问过的串口
        // const ports = await navigator.serial.getPorts();
    }
    // 选择串口并打开
    async open() {
        // 选择要打开的串口
        try {
            this.port = await navigator.serial.requestPort();
            if (this.port) {
                this.port.addEventListener("disconnect", (event) => {
                    this.isOpen = false;
                });
                await this.port.open({
                    dataBits: this.databits, stopBits: this.stopbits, parity: this.parity,
                    baudRate: this.bps, flowControl: this.flowControl
                });
                this.isOpen = true;
                this.portWriter = this.port.writable.getWriter();
                //异步接收数据
                while (this.port.readable && this.isOpen) {
                    try {
                        this.portReader = this.port.readable.getReader();
                        while (true) {
                            const { value, done } = await this.portReader.read();
                            if (done) { //portReader.cancel()会运行到此
                                this.portReader.releaseLock();
                                if (this.portWriter != null) {
                                    this.portWriter.releaseLock();
                                    this.portWriter = null;
                                }
                                break;
                            }
                            if (this.dataCallback) this.dataCallback(value);
                        }
                    } catch (error) { }
                }
            }
        } catch (error) {
            // DOMException: Failed to execute 'requestPort' on 'Serial': No port selected by the user.
            // DOMException: Failed to execute 'open' on 'SerialPort': Failed to open serial port.
            console.log(error);
            // 除了用户取消，其它错误弹出提示
            if (!error.toString().endsWith('No port selected by the user.')) {
                let errs = error.toString().split(":");
                if (errs.length > 2) {
                    alert(errs[2].trim());
                }
            } else {
                return;
            }
        }
        try {
            await this.port.close();
        } catch (error) { }
    }

    async close() {
        try {
            this.isOpen = false;
            this.portReader.cancel();
            // await port.close();
        } catch (error) {
            console.error(error);
        } finally {
            this.writer = null;
        }
    }
    // 发送字节(string/Uint8Array)数据
    async sendBytes(data) {
        // test
        // 下面数据分别对应hello的ascall码
        // const data = new Uint8Array([104, 101, 108, 108, 111]);
        // await this.writer.write(data);
        // 验证是否可发送数据
        if (this.port == null || data == undefined) return;
        console.log(data);
        await this.portWriter.write(data);
        // this.portWriter.releaseLock();//释放后就不能重新写了
    }

    async sendData(data) {
        const bytes = new TextEncoder("gbk").encode(data)
        this.sendBytes(bytes);
    }
}
