class BrowserFile {
    constructor() {
        this.fileHandler = null;
        this.fileName = null;
        this.fileData = null;
    }

    // 选择文件
    async ChoiceFile(opts) {
        // eg:opts
        // const opts = {
        //     types: [{ description: "Images", accept: { "images/*": [".jpg",".jpeg",".png"] } }],
        //     excludeAcceptAllOption: true,
        //     multiple: false,
        // };
        try {
            // 需要浏览器支持(Chrome 86+)
            const [fileHandler] = await window.showOpenFilePicker(opts);
            if (fileHandler) {
                this.fileHandler = fileHandler;
                this.fileData = await this.fileHandler.getFile();
                this.fileName = this.fileData.name;
            }
        } catch (error) { }
    }

    // 存文件
    async fileSaveAs(opts) {
        // eg:opts
        // const opts = {
        //     types: [{ description: 'xxx', accept: { 'text/plain': ['.txt'] } }],
        //     suggestedName: "123.txt",
        // };
        return await window.showSaveFilePicker(opts);
    }

    async writeFile(contents) {
        // createWritable()创建一个可写流对象WritableStream
        const writable = await this.fileHandler.createWritable();
        // 通过管道将数据传输到文件
        await writable.write(contents);
        // 管道使用完毕后需要关闭
        await writable.close();
    }
}