const API_BASE = "https://api.mail.tm";

let token = "";
let currentEmail = "";
let currentPassword = "";
let refreshTimer = null;

let allMessages = [];
let otpHistoryData = [];

/* =========================
   DOM
========================= */

const emailInput =
document.getElementById("emailAddress");

const generateBtn =
document.getElementById("generateBtn");

const refreshBtn =
document.getElementById("refreshBtn");

const copyEmailBtn =
document.getElementById("copyEmailBtn");

const copyOtpBtn =
document.getElementById("copyOtpBtn");

const mailList =
document.getElementById("mailList");

const mailContent =
document.getElementById("mailContent");

const domainLabel =
document.getElementById("domainLabel");

const mailCount =
document.getElementById("mailCount");

const messageCounter =
document.getElementById("messageCounter");

const statEmails =
document.getElementById("statEmails");

const otpCode =
document.getElementById("otpCode");

const otpHistory =
document.getElementById("otpHistory");

const statusText =
document.getElementById("statusText");

const searchInput =
document.getElementById("searchInput");

const languageSelect =
document.getElementById("languageSelect");

/* =========================
   UTIL
========================= */

function setStatus(text){

    if(statusText){
        statusText.textContent = text;
    }

}

function randomString(length){

    const chars =
    "abcdefghijklmnopqrstuvwxyz0123456789";

    let result = "";

    for(
        let i = 0;
        i < length;
        i++
    ){

        result += chars[
            Math.floor(
                Math.random()
                * chars.length
            )
        ];

    }

    return result;

}

function saveLocal(){

    localStorage.setItem(
        "vaultmail_otp",
        JSON.stringify(
            otpHistoryData
        )
    );

}

function loadLocal(){

    const saved =
    localStorage.getItem(
        "vaultmail_otp"
    );

    if(saved){

        try{

            otpHistoryData =
            JSON.parse(saved);

        }
        catch(e){}

    }

}

/* =========================
   MAIL.TM
========================= */

async function getDomain(){

    const response =
    await fetch(
        API_BASE +
        "/domains"
    );

    const data =
    await response.json();

    if(
        !data["hydra:member"] ||
        !data["hydra:member"].length
    ){

        throw new Error(
            "도메인 없음"
        );

    }

    return data[
        "hydra:member"
    ][0].domain;

}

async function createMailbox(){

    try{

        setStatus(
            "Creating..."
        );

        const domain =
        await getDomain();

        currentEmail =
        randomString(10)
        +
        "@"
        +
        domain;

        currentPassword =
        randomString(12);

        domainLabel.textContent =
        domain;

        const createResponse =
        await fetch(
            API_BASE +
            "/accounts",
            {
                method:"POST",
                headers:{
                    "Content-Type":
                    "application/json"
                },
                body:JSON.stringify({
                    address:
                    currentEmail,

                    password:
                    currentPassword
                })
            }
        );

        if(
            !createResponse.ok
        ){

            throw new Error(
                "생성 실패"
            );

        }

        const tokenResponse =
        await fetch(
            API_BASE +
            "/token",
            {
                method:"POST",
                headers:{
                    "Content-Type":
                    "application/json"
                },
                body:JSON.stringify({
                    address:
                    currentEmail,

                    password:
                    currentPassword
                })
            }
        );

        const tokenData =
        await tokenResponse.json();

        token =
        tokenData.token;

        emailInput.value =
        currentEmail;

        setStatus(
            "Active"
        );

        await loadMessages();

        startAutoRefresh();

    }
    catch(error){

        console.error(
            error
        );

        setStatus(
            "Error"
        );

    }

}

async function loadMessages(){

    if(!token){
        return;
    }

    try{

        const response =
        await fetch(
            API_BASE +
            "/messages",
            {
                headers:{
                    Authorization:
                    "Bearer "
                    + token
                }
            }
        );

        const data =
        await response.json();

        allMessages =
        data[
            "hydra:member"
        ] || [];

        mailCount.textContent =
        allMessages.length;

        messageCounter.textContent =
        allMessages.length;

        statEmails.textContent =
        allMessages.length;

        renderMessages(
            allMessages
        );

    }
    catch(error){

        console.error(
            error
        );

    }

}

function startAutoRefresh(){

    if(refreshTimer){

        clearInterval(
            refreshTimer
        );

    }

    refreshTimer =
    setInterval(
        loadMessages,
        10000
    );

}
/* =========================
   MESSAGE LIST
========================= */

function renderMessages(mails){

    if(!mailList){
        return;
    }

    if(!mails.length){

        mailList.innerHTML =
        `
        <div class="empty-state">
            No emails yet
        </div>
        `;

        return;

    }

    mailList.innerHTML = "";

    mails.forEach(mail => {

        const item =
        document.createElement("div");

        item.className =
        "mail-item";

        item.innerHTML =
        `
        <div class="mail-subject">
            ${mail.subject || "(No Subject)"}
        </div>

        <div class="mail-from">
            ${mail.from?.address || ""}
        </div>
        `;

        item.addEventListener(
            "click",
            () => {

                openMail(
                    mail.id
                );

            }
        );

        mailList.appendChild(
            item
        );

    });

}

/* =========================
   OPEN MAIL
========================= */

async function openMail(id){

    try{

        const response =
        await fetch(
            API_BASE +
            "/messages/" +
            id,
            {
                headers:{
                    Authorization:
                    "Bearer " +
                    token
                }
            }
        );

        const mail =
        await response.json();

        let content =
        "No Content";

        if(mail.text){

            content =
            mail.text;

        }
        else if(
            mail.html &&
            mail.html.length
        ){

            content =
            mail.html[0];

        }
        else if(
            mail.intro
        ){

            content =
            mail.intro;

        }

        mailContent.innerHTML =
        `
        <h2>
            ${mail.subject || ""}
        </h2>

        <hr>

        <div>
            ${content}
        </div>
        `;

        detectOTP(
            content
        );

    }
    catch(error){

        console.error(
            error
        );

        mailContent.innerHTML =
        "메일을 불러올 수 없습니다.";

    }

}

/* =========================
   OTP
========================= */

function detectOTP(content){

    const match =
    String(content)
    .match(
        /\b\d{4,8}\b/
    );

    if(match){

        const otp =
        match[0];

        otpCode.textContent =
        otp;

        addOtpHistory(
            otp
        );

    }
    else{

        otpCode.textContent =
        "------";

    }

}

function addOtpHistory(code){

    if(
        otpHistoryData.includes(
            code
        )
    ){
        return;
    }

    otpHistoryData.unshift(
        code
    );

    if(
        otpHistoryData.length > 20
    ){

        otpHistoryData =
        otpHistoryData.slice(
            0,
            20
        );

    }

    renderOtpHistory();

    saveLocal();

}

function renderOtpHistory(){

    if(!otpHistory){
        return;
    }

    otpHistory.innerHTML = "";

    otpHistoryData.forEach(code => {

        const li =
        document.createElement(
            "li"
        );

        li.textContent =
        code;

        otpHistory.appendChild(
            li
        );

    });

}

/* =========================
   NOTIFICATION
========================= */

async function enableNotification(){

    if(
        !("Notification" in window)
    ){
        return;
    }

    if(
        Notification.permission
        !== "granted"
    ){

        await Notification.requestPermission();

    }

}

function notifyNewMail(subject){

    if(
        Notification.permission
        !== "granted"
    ){
        return;
    }

    new Notification(
        "VaultMail",
        {
            body:
            subject ||
            "새 메일 도착"
        }
    );

}

/* =========================
   NEW MAIL CHECK
========================= */

let lastMailCount = 0;

function monitorNewMail(){

    if(
        allMessages.length >
        lastMailCount
    ){

        if(
            allMessages[0]
        ){

            notifyNewMail(
                allMessages[0].subject
            );

        }

    }

    lastMailCount =
    allMessages.length;

}

setInterval(
    monitorNewMail,
    5000
);
/* =========================
   SEARCH
========================= */

function searchMessages(keyword){

    keyword =
    keyword
    .toLowerCase()
    .trim();

    if(!keyword){

        renderMessages(
            allMessages
        );

        return;
    }

    const filtered =
    allMessages.filter(mail => {

        const subject =
        (mail.subject || "")
        .toLowerCase();

        const from =
        (
            mail.from?.address ||
            ""
        )
        .toLowerCase();

        return (
            subject.includes(
                keyword
            )
            ||
            from.includes(
                keyword
            )
        );

    });

    renderMessages(
        filtered
    );

}

/* =========================
   COPY EMAIL
========================= */

async function copyEmail(){

    if(
        !currentEmail
    ){
        return;
    }

    try{

        await navigator
        .clipboard
        .writeText(
            currentEmail
        );

        setStatus(
            "Email Copied"
        );

        setTimeout(() => {

            setStatus(
                "Active"
            );

        },1500);

    }
    catch(error){

        console.error(
            error
        );

    }

}

/* =========================
   COPY OTP
========================= */

async function copyOtp(){

    const code =
    otpCode.textContent;

    if(
        !code ||
        code === "------"
    ){
        return;
    }

    try{

        await navigator
        .clipboard
        .writeText(
            code
        );

        setStatus(
            "OTP Copied"
        );

        setTimeout(() => {

            setStatus(
                "Active"
            );

        },1500);

    }
    catch(error){

        console.error(
            error
        );

    }

}

/* =========================
   LANGUAGE
========================= */

const translations = {

    ko:{
        ready:"준비",
        active:"활성",
        copied:"복사 완료"
    },

    en:{
        ready:"Ready",
        active:"Active",
        copied:"Copied"
    },

    ja:{
        ready:"準備完了",
        active:"有効",
        copied:"コピー完了"
    },

    zh:{
        ready:"准备",
        active:"活动",
        copied:"已复制"
    }

};

function setLanguage(lang){

    localStorage.setItem(
        "vaultmail_lang",
        lang
    );

}

function loadLanguage(){

    const lang =
    localStorage.getItem(
        "vaultmail_lang"
    );

    if(
        lang &&
        languageSelect
    ){

        languageSelect.value =
        lang;

    }

}

/* =========================
   EVENTS
========================= */

if(generateBtn){

    generateBtn
    .addEventListener(
        "click",
        createMailbox
    );

}

if(refreshBtn){

    refreshBtn
    .addEventListener(
        "click",
        loadMessages
    );

}

if(copyEmailBtn){

    copyEmailBtn
    .addEventListener(
        "click",
        copyEmail
    );

}

if(copyOtpBtn){

    copyOtpBtn
    .addEventListener(
        "click",
        copyOtp
    );

}

if(searchInput){

    searchInput
    .addEventListener(
        "input",
        function(){

            searchMessages(
                this.value
            );

        }
    );

}

if(languageSelect){

    languageSelect
    .addEventListener(
        "change",
        function(){

            setLanguage(
                this.value
            );

        }
    );

}

/* =========================
   INIT
========================= */

window.addEventListener(
    "load",
    async function(){

        loadLocal();

        renderOtpHistory();

        loadLanguage();

        await enableNotification();

        if(mailContent){

            mailContent.innerHTML =
            `
            <div class="empty-state">
                Select an email
            </div>
            `;

        }

        if(otpCode){

            otpCode.textContent =
            "------";

        }

        setStatus(
            "Ready"
        );

    }
);