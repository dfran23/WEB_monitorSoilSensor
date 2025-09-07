// 历史命令
class HistoryCmd {
    constructor(key, maxCount) {
        this.key = key;
        this.maxCount = maxCount;
        this.cmds = [];
        this.index = -1;
        this.load();
    }
    // 从配置加载
    load() {
        let item = localStorage.getItem(this.key);
        if (item) this.cmds = JSON.parse(item);
    }
    // 保存指令
    save() {
        localStorage.setItem(this.key, JSON.stringify(this.cmds));
    }
    // 清空所有指令
    clear(cmd) {
        if (cmd != undefined && cmd != "") {
            this.cmds = this.cmds.filter(item => item !== cmd);
        } else {
            this.cmds.length = 0;
            this.index = -1;
        }
        this.save();
    }

    // 根据序号获得历史命令
    getHistoryCmd(index) {
        if (this.cmds.length > 0) {
            if (index == -1) index = this.cmds.length - 1;
            return this.cmds[index];
        }
        return "";
    }
    // 上一个指令
    getLastCmd(last) {
        if (!last) this.index--;
        this.index = this.index >= 0 ? this.index : this.cmds.length - 1;
        return this.getHistoryCmd(this.index);
    }

    //下一个指令
    getNextCmd() {
        this.index++;
        this.index = this.index < this.cmds.length ? this.index : 0;
        return this.getHistoryCmd(this.index);
    }

    // 更新最后的指令
    updateLastCmd(cmd) {
        if (cmd == undefined || typeof cmd !== "string" || cmd.length == 0) return;
        if (this.cmds.findIndex(x => x == cmd) != -1) return;
        // 列表中为空时直接添加
        if (this.cmds.length == 0) this.cmds.push(cmd);
        // 和最后1个指令不同
        else if (this.cmds[this.cmds.length - 1] != cmd) {
            if (this.cmds.length >= this.maxCount) this.cmds.shift(); // 删除第一个元素
            this.cmds.push(cmd); //添加新元素
        }
        this.save();
    }
}