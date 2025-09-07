/**
 * 将字节数据转为对应的16进制字符串
 * @param {*} uint8Array 
 * @returns 
 */
function bytes2HexString(uint8Array, split) {
    let hexStr = '';
    let len = uint8Array.length;
    split = split || '';
    for (let i = 0; i < len; i++) {
        hexStr += uint8Array[i].toString(16).padStart(2, '0');
        if (i != len - 1)
            hexStr += split;
    }
    return hexStr;
}

/**
 * 连接2个Uint8Array
 * @param {*} a 
 * @param {*} b 
 * @returns 
 */
function concatUint8Arrays(a, b) {
    if (a && b) {
        let c = new Uint8Array(a.length + b.length);
        let i;
        for (i = 0; i < a.length; i++) {
            c[i] = a[i];
        }
        for (i = 0; i < b.length; i++) {
            c[i + a.length] = b[i];
        }
        return c;
    }
    return a || b;
}
