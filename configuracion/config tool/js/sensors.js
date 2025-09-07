//传感器数据
var Sensors = [
    // 定义说明
    // label: 显示名称
    // name: 传感器名称(不要使用中文)
    // bps: 传感器通信速率
    // parity: 通信检验位,0=无检验,1=偶检验,2=奇检验
    // databit: 数据位,0=8位，1=9位
    // stopbit: 停止位,0=1位，1=2位
    // regs: 寄存器数据定义
    //    name:显示名称
    //    icon: images目录下的图片作为图标
    //    value: 值(默认应该使用0)
    //    unit: 单位
    //    slaveAddr: 从机地址1-255
    //    regAddr: 寄存器地址0-65535
    //    regType: 1=COIL,2=DI,3=KEEP/HOLDING,4=INPUT
    //    valType: 0=16位整数
    //             1=16位整数，交换高低字节
    //             2=16位无符号整数
    //             3=16位无符号整数，交换高低字节
    //             4=32位整数
    //             5=32位整数，交换高16位和低16位
    //             6=32位无符号整数
    //             7=32位无符号整数，交换高16位和低16位
    //             8=浮点数(IEEE754)
    //             9=浮点数(IEEE754)，交换高16位和低16位
    //    scale: 转换系数(实际值=采样值*scale-调整值)
    //    adj: 调整值(实际值=采样值*scale-调整值)


    { //
        label: "NPKTHCPH-S", //传感器选择列表中的显示名
        name: "soil", //(不要使用中文)
        bps: 4800, //传感器通信速率
        parity: 0, //通信检验位,0=无检验,1=偶检验,2=奇检验
        databit: 0, //数据位,0=8位，1=9位
        stopbit: 0, //停止位,0=1位，1=2位
        regs: [ //传感器数据点,可以配置不同的传感器
            { name: 'Humidity', icon: 'H_gray.png', value: 0, unit: '%', slaveAddr: 1, regAddr: 0, regType: 3, valType: 0, scale: 0.1, adj: 0.0 },
            { name: 'Temperature', icon: 'T_gray.png', value: 0, unit: '°C', slaveAddr: 1, regAddr: 1, regType: 3, valType: 0, scale: 0.1, adj: 0.0 },
            { name: 'EC', icon: 'EC_gray.png', value: 0, unit: 'us/cm', slaveAddr: 1, regAddr: 2, regType: 3, valType: 0, scale: 1, adj: 0.0 },
            { name: 'PH', icon: 'PH_gray.png', value: 0, unit: 'pH', slaveAddr: 1, regAddr: 3, regType: 3, valType: 0, scale: 0.1, adj: 0.0 },
            { name: 'N', icon: 'NPK_gray.png', value: 0, unit: 'mg/kg', slaveAddr: 1, regAddr: 4, regType: 3, valType: 0, scale: 1, adj: 0.0 },
            { name: 'P', icon: 'NPK_gray.png', value: 0, unit: 'mg/kg', slaveAddr: 1, regAddr: 5, regType: 3, valType: 0, scale: 1, adj: 0.0 },
            { name: 'K', icon: 'NPK_gray.png', value: 0, unit: 'mg/kg', slaveAddr: 1, regAddr: 6, regType: 3, valType: 0, scale: 1, adj: 0.0 },
        ],
    }
]