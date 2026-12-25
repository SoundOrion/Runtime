using System.Net.Http;
using Microsoft.Extensions.Hosting;
using System.Text;

internal static class Startup
{
    static readonly string[] Modes = ["Nomad","File","Http","Manual","Demo","Temporal"];
    public static Settings? Select(Settings s)
    {
        int index=Array.FindIndex(Modes,m=>m.Equals(s.Mode,StringComparison.OrdinalIgnoreCase));
        if(index<0) throw new InvalidDataException("Mode は Temporal / Nomad / File / Http / Manual / Demo から指定してください。");
        if(!s.ShowPicker)return s with {Mode=Modes[index]};
        using var dialog=new Form { Text="RUNTIME RACER   /   データソース", ClientSize=new Size(570,285),
            StartPosition=FormStartPosition.CenterScreen, FormBorderStyle=FormBorderStyle.FixedDialog,
            MaximizeBox=false,MinimizeBox=false,BackColor=Color.FromArgb(13,24,39),ForeColor=Color.White,
            Font=new Font("Yu Gothic UI",10F),AutoScaleMode=AutoScaleMode.Dpi };
        var label=new Label {Text="監視データの取得方法",Left=24,Top=19,Width=520};
        var combo=new ComboBox {Left=24,Top=48,Width=522,DropDownStyle=ComboBoxStyle.DropDownList};
        combo.Items.AddRange(new object[]{"Nomad　／　raw_exec タスクを監視","外部 CSV　／　ファイルを定期読込","HTTP(S)　／　CSV を定期取得","手動　／　CSV を一度だけ開く","デモ　／　サンプル再生","Temporal　／　Worker と Queue を監視"});
        var hint=new Label {Left=24,Top=95,Width=522,Height=27};
        var path=new TextBox {Left=24,Top=126,Width=433};
        var browse=new Button {Left=465,Top=124,Width=81,Height=32,Text="参照",FlatStyle=FlatStyle.Flat};
        var cycle=new NumericUpDown {Left=24,Top=175,Minimum=2,Maximum=60,Value=Math.Clamp(s.IntervalSeconds,2,60),Width=75};
        var unit=new Label {Left=108,Top=178,Width=345,Text="秒ごとに更新"};
        var ok=new Button {Left=395,Top=223,Width=151,Height=40,Text="開始  →",BackColor=Color.Turquoise,ForeColor=Color.Black,FlatStyle=FlatStyle.Flat};
        string[] paths=[s.CsvFolder,s.ExternalCsv,s.HttpUrl,s.ExternalCsv,"",s.CsvFolder];
        int previous=-1;
        combo.SelectedIndexChanged+=(_,_)=>{
            if(previous>=0)paths[previous]=path.Text;
            int i=previous=combo.SelectedIndex;
            hint.Text=i switch{0 or 5=>"保存先（live.csv を毎回上書きします）",1=>"読取専用 CSV パス（共有フォルダも可）",2=>"CSV の URL",3=>"再生する CSV ファイル",_=>"サンプルデータを使います。監視は行いません。"};
            path.Text=paths[i];path.Visible=i!=4;browse.Visible=i is 1 or 3;
            path.Width=browse.Visible?433:522;
            cycle.Visible=unit.Visible=i<3||i==5;
        };
        browse.Click+=(_,_)=>{using var f=new OpenFileDialog {Filter="CSV|*.csv|All|*.*"};if(f.ShowDialog(dialog)==DialogResult.OK)path.Text=f.FileName;};
        ok.Click+=(_,_)=>{if(previous!=4&&string.IsNullOrWhiteSpace(path.Text)){path.Focus();return;}dialog.DialogResult=DialogResult.OK;};
        dialog.Controls.AddRange(new Control[]{label,combo,hint,path,browse,cycle,unit,ok});
        combo.SelectedIndex=index;dialog.AcceptButton=ok;
        if(dialog.ShowDialog()!=DialogResult.OK)return null;
        s=s with {Mode=Modes[previous],IntervalSeconds=(int)cycle.Value};
        return previous switch {0 or 5=>s with {CsvFolder=path.Text},2=>s with {HttpUrl=path.Text},_=>s with {ExternalCsv=path.Text}};
    }
}

internal sealed class CsvReaderWorker(Settings settings,Action<string,string> deliver):BackgroundService
{
    const int Limit=16000000;
    protected override async Task ExecuteAsync(CancellationToken token)
    {
        using var client=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false})
            { Timeout=TimeSpan.FromSeconds(10),MaxResponseContentBufferSize=Limit };
        using var timer=new PeriodicTimer(TimeSpan.FromSeconds(settings.IntervalSeconds));
        var utf8=new UTF8Encoding(false,true);
        do {
            try {
                byte[] bytes;
                if(settings.Mode=="Http")bytes=await client.GetByteArrayAsync(settings.HttpUrl,token).ConfigureAwait(false);
                else {
                    using var file=new FileStream(settings.ExternalCsv,FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete,65536,true);
                    if(file.Length>Limit)throw new IOException("CSV が 16 MB を超えています");
                    bytes=new byte[(int)file.Length];
                    await file.ReadExactlyAsync(bytes.AsMemory(),token).ConfigureAwait(false);
                }
                string csv=utf8.GetString(bytes);
                if(string.IsNullOrWhiteSpace(csv))throw new IOException("CSV が空です");
                deliver(csv,"");
            }catch(Exception e) when(!token.IsCancellationRequested){deliver("",e.Message);}
            if(settings.Mode=="Manual")return;
        }while(await timer.WaitForNextTickAsync(token).ConfigureAwait(false));
    }
}
