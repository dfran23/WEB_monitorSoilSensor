
// 串口数据处理程序
async function SG10UsbDataHandler(value) {
    let data = value;
    if (!serialPort.isStringData) data = new TextDecoder('gbk').decode(value);
    if (app.usb.linedata.length > 1024 * 1024) app.usb.linedata = ''; //限制最大长度1M
    app.usb.linedata += data;
    if (data.endsWith('\n')) {
        app.usb.log += app.usb.linedata;
        await app.executeCmd(app.usb.linedata);
        app.usb.linedata = '';
    }
    // if (app.usb.linedata.indexOf('\n') != -1) {
    //     let lines = app.usb.linedata.split('\n');
    //     app.usb.linedata = data.endsWith('\n') ? '' : lines.pop();//最后可能不是完整的行数据
    //     lines.forEach(line => {
    //         app.usb.log += line + '\n';
    //         if (ymodem.state != YmodemState.None) {
    //             if (line.indexOf("Press 'c' to IAP mode") != -1) {
    //                 ymodem.state = YmodemState.Wait;
    //                 // app.serialPort.sendData("ccc");
    //                 app.serialPort.sendBytes(new Uint8Array([99]));
    //                 app.usb.log += "等待设备回应升级请求";
    //             }
    //             else if (line.indexOf("ready to upgrade") != -1) {
    //                 ymodem.state = YmodemState.Ready;
    //                 // serialPort.isStringData = false;
    //                 app.usb.log += "正在进行格式化请等待，大概需要10秒，然后会开始发送数据";
    //             }
    //         }
    //     });
    // } else if (ymodem.state >= YmodemState.Ready) {
    //     console.log(value);
    //     ymodem.recvData(value);
    //     app.usb.linedata = '';
    // }
    app.$nextTick(() => {
        let textarea = document.getElementById('usbLog');
        if (textarea != document.activeElement)
            textarea.scrollTop = textarea.scrollHeight;
    })
}