var LanguageTool = {
    i18n: new VueI18n({
        //定义默认语言
        locale: messages.default,
        messages,
    }),
    // 修改语言并且保存
    change(lan) {
        LanguageTool.i18n.locale = lan;
        localStorage.setItem('user_lan', lan);
        // let data = "const messages = {en: lan_en,cn: lan_cn,default: '" + lan + "'}";
        // system.SaveFile("js/language.js", data, false);
    },
    // 获得i18n语言对象
    getInstance() {
        return LanguageTool.i18n;
    }
}