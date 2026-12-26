using System.Net;
using System.Net.Mail;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

internal record MailOptions
{
    public bool Enabled {get;init;}
    public string Provider {get;init;}="SMTP";
    public string SmtpHost {get;init;}="";
    public int SmtpPort {get;init;}=587;
    public bool EnableSsl {get;init;}=true;
    public string Username {get;init;}="";
    public string PasswordEnvironment {get;init;}="RUNTIME_SMTP_PASSWORD";
    public string TenantId {get;init;}="";
    public string ClientId {get;init;}="";
    public string SecretEnvironment {get;init;}="RUNTIME_GRAPH_SECRET";
    public string From {get;init;}="";
    public string[] To {get;init;}=[];
    public bool NotifyWarning {get;init;}
    public bool NotifyFailure {get;init;}=true;
    public bool NotifyOffline {get;init;}=true;
    public bool NotifyRecovery {get;init;}=true;
    public int ReminderMinutes {get;init;}=60;
    public bool AttachScreenshot {get;init;}=true;
    public int ScreenshotDelaySeconds {get;init;}=2;
    public string ScreenshotFolder {get;init;}="";
    public bool FocusOnAlert {get;init;}=true;
}

internal static class IncidentMail
{
    internal record Item(string Host,string Kind,string Text);
    static readonly HttpClient Http=new(new HttpClientHandler{AllowAutoRedirect=false});
    static string Secret(string key)=>!string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(key))
        ? Environment.GetEnvironmentVariable(key)! : throw new InvalidOperationException("環境変数未設定 "+key);

    public static async Task Attach(CoreWebView2 core,Settings settings,Uri page,StatusStrip bar,Form form)
    {
        var o=settings.MailNotification;
        if(o==null||settings.Mode is "Demo" or "Manual")return;
        var label=new ToolStripStatusLabel("メール OFF");
        bar.Items.Add(label);
        bool Local(string url)=>Uri.TryCreate(url,UriKind.Absolute,out var u)&&u==page;
        var camera=new SemaphoreSlim(1);
        var sender=new SemaphoreSlim(1);
        int pending=0;
        async Task Queue(Item[] items,bool test)
        {
            if(pending>=24){label.Text="メール待機上限・未送信";return;}
            pending++;
            try
            {
                var when=DateTimeOffset.Now;
                label.Text="メール準備中";
                var first=items[0];
                var title=$"【{first.Kind}】{form.Text} / {first.Host}"+(items.Length>1?$" ほか{items.Length-1}件":"");
                title=title.Replace('\r',' ').Replace('\n',' ');
                var body=$"{form.Text}\r\n検知日時 {when:yyyy-MM-dd HH:mm:ss zzz}\r\n\r\n"+
                    string.Join("\r\n\r\n",items.Select(i=>$"【{i.Kind}】 {i.Host}\r\n{i.Text}"));
                byte[] image=[];
                string note="";
                if(o.AttachScreenshot||!string.IsNullOrWhiteSpace(o.ScreenshotFolder))
                {
                    await camera.WaitAsync();
                    try
                    {
                        if(!Local(core.Source)||form.WindowState==FormWindowState.Minimized)throw new InvalidOperationException();
                        if(!test&&o.FocusOnAlert){
                            var ok=await core.ExecuteScriptAsync("window.mailFocus("+JsonSerializer.Serialize(first.Host)+")").WaitAsync(TimeSpan.FromSeconds(3));
                            if(ok!="true")throw new InvalidOperationException();
                        }
                        await Task.Delay(Math.Clamp(o.ScreenshotDelaySeconds,0,15)*1000+150);
                        if(!Local(core.Source)||form.WindowState==FormWindowState.Minimized)throw new InvalidOperationException();
                        using var stream=new MemoryStream();
                        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg,stream).WaitAsync(TimeSpan.FromSeconds(5));
                        if(stream.Length<4)throw new IOException();
                        image=stream.ToArray();
                        body+=$"\r\n\r\n画面取得 {DateTimeOffset.Now:yyyy-MM-dd HH:mm:ss zzz}";
                    }
                    catch(Exception){note="画像なし";body+="\r\n画面を取得できませんでした。";}
                    finally{camera.Release();}
                }
                var file=$"incident-{when:yyyyMMdd-HHmmss-fff}-{Guid.NewGuid():N}.jpg";
                await sender.WaitAsync();
                try
                {
                    await Task.Run(async ()=>{
                        if(image.Length>0&&!string.IsNullOrWhiteSpace(o.ScreenshotFolder))
                        try{
                            var dir=(settings with {CsvFolder=o.ScreenshotFolder}).ResolveCsvFolder();
                            Directory.CreateDirectory(dir);
                            await File.WriteAllBytesAsync(Path.Combine(dir,file),image);
                        }catch(Exception){note="画像保存失敗";}
                        if(!o.AttachScreenshot)image=[];
                        if(image.Length>2800000){image=[];body+="\r\n容量超過のため添付省略";note="容量超過";}
                        using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(40));
                        await Send(o,title,body,file,image,timeout.Token);
                    });
                    if(!form.IsDisposed)label.Text=$"メール受付済 {DateTime.Now:HH:mm:ss} {note}";
                }
                finally{sender.Release();}
            }
            catch(Exception ex){
                if(!form.IsDisposed){
                    label.Text="メール失敗 "+(ex is SmtpException smtp?smtp.StatusCode.ToString():ex is HttpRequestException h?h.StatusCode?.ToString()??"HTTP":ex.GetType().Name);
                    label.ToolTipText=ex is InvalidOperationException?ex.Message:"送信設定と接続先を確認してください";
                }
            }
            finally{pending--;}
        }
        var button=new ToolStripStatusLabel("テスト送信"){IsLink=true};
        bar.Items.Add(button);
        button.Click+=async (_,_)=>{
            if(MessageBox.Show(form,"テストメールを送信しますか？"+(o.AttachScreenshot?" 現在の画面を添付します。":"")+"\n"+string.Join(", ",o.To),"送信確認",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
            button.Enabled=false;
            try{await Queue([new Item("TEST","テスト","通知の動作確認です。障害ではありません。")],true);}
            finally{if(!form.IsDisposed)button.Enabled=true;}
        };
        if(!o.Enabled)return;
        var policy=JsonSerializer.Serialize(new{o.NotifyFailure,o.NotifyWarning,o.NotifyRecovery,o.NotifyOffline,o.ReminderMinutes});
        await core.AddScriptToExecuteOnDocumentCreatedAsync("window.runtimeAlerts="+policy+";");
        label.Text="メール ON";
        core.WebMessageReceived+=async (_,e)=>{
            if(!Local(e.Source)||!Local(core.Source))return;
            try{
                using var doc=JsonDocument.Parse(e.WebMessageAsJson);
                if(doc.RootElement.ValueKind!=JsonValueKind.Object||!doc.RootElement.TryGetProperty("runtimeMail",out var data))return;
                var items=data.Deserialize<Item[]>();
                if(items is {Length:>0 and <=64})await Queue(items,false);
            }catch(Exception){if(!form.IsDisposed)label.Text="メール通知データ異常";}
        };
    }

    static async Task Send(MailOptions o,string title,string body,string file,byte[] image,CancellationToken ct)
    {
        var from=new MailAddress(o.From).Address;
        var to=o.To.Select(a=>new MailAddress(a).Address).ToArray();
        if(to.Length==0)throw new InvalidOperationException("To 未設定");
        if(o.Provider=="SMTP"){
            if(string.IsNullOrWhiteSpace(o.SmtpHost))throw new InvalidOperationException("SmtpHost 未設定");
            using var smtp=new SmtpClient(o.SmtpHost,o.SmtpPort){EnableSsl=o.EnableSsl,UseDefaultCredentials=false};
            if(!string.IsNullOrWhiteSpace(o.Username)){
                if(!o.EnableSsl)throw new InvalidOperationException("認証時は STARTTLS が必要です");
                smtp.Credentials=new NetworkCredential(o.Username,Secret(o.PasswordEnvironment));
            }
            using var mail=new MailMessage{From=new MailAddress(from),Subject=title,Body=body,SubjectEncoding=Encoding.UTF8,BodyEncoding=Encoding.UTF8};
            foreach(var a in to)mail.To.Add(a);
            if(image.Length>0)mail.Attachments.Add(new Attachment(new MemoryStream(image),file,"image/jpeg"));
            await smtp.SendMailAsync(mail,ct);
            return;
        }
        if(o.Provider!="Graph")throw new InvalidOperationException("Provider は SMTP または Graph");
        using var form=new FormUrlEncodedContent(new Dictionary<string,string>{
            ["client_id"]=Guid.Parse(o.ClientId).ToString(),["client_secret"]=Secret(o.SecretEnvironment),
            ["scope"]="https://graph.microsoft.com/.default",["grant_type"]="client_credentials"});
        using var auth=await Http.PostAsync($"https://login.microsoftonline.com/{Guid.Parse(o.TenantId)}/oauth2/v2.0/token",form,ct);
        auth.EnsureSuccessStatusCode();
        using var token=JsonDocument.Parse(await auth.Content.ReadAsStringAsync(ct));
        using var req=new HttpRequestMessage(HttpMethod.Post,"https://graph.microsoft.com/v1.0/users/"+Uri.EscapeDataString(from)+"/sendMail");
        req.Headers.Authorization=new("Bearer",token.RootElement.GetProperty("access_token").GetString());
        var attachments=new List<Dictionary<string,string>>();
        if(image.Length>0)attachments.Add(new(){["@odata.type"]="#microsoft.graph.fileAttachment",["name"]=file,["contentType"]="image/jpeg",["contentBytes"]=Convert.ToBase64String(image)});
        req.Content=JsonContent.Create(new{message=new{subject=title,body=new{contentType="Text",content=body},toRecipients=to.Select(address=>new{emailAddress=new{address}}),attachments}});
        using var response=await Http.SendAsync(req,ct);
        response.EnsureSuccessStatusCode();
    }
}
