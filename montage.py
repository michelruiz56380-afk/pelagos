"""Assemble the two 18 s, 24 fps gameplay edits with the browser-rendered titles."""
import subprocess
from pathlib import Path
from PIL import Image,ImageEnhance
for v in [0,1]:
    def load(n):return Image.open('/tmp/reel%d%s.png'%(v,n)).convert('RGBA')
    size=(1080,1920) if v else (1920,1080)
    name='Pelagos-vertical.mp4' if v else 'Pelagos-horizontal.mp4'
    proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-s','%dx%d'%size,'-pix_fmt','rgb24','-r','24','-i','-','-i','mix.wav','-threads','3','-c:v','libx264','-preset','veryfast','-crf','15','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','224k','-movflags','+faststart',name],stdin=subprocess.PIPE)
    def write(im,n=1):
        a=im.convert('RGB').tobytes()
        for _ in range(n):proc.stdin.write(a)
    def cut(a,b,n=5):
        for i in range(1,n+1):write(Image.blend(a,b,i/(n+1)))
    home,gear,end=map(load,['home','gear','end'])
    white=Image.new('RGBA',size,'#ceffff')
    dark=Image.new('RGBA',size,'#001427')
    hud=[load('hud%d'%j) for j in range(4)]
    for i in range(3):
        label=load('tag%d'%i)
        for t in range(72):
            frame=Image.open('/tmp/frames/f%d.jpg'%(1000+i*96+t+2))
            if v:
                x=[278,280,280][i]
                frame=frame.crop((x,0,x+720,1280))
            else:
                y=[260,233,251][i]
                frame=frame.crop((0,y,1280,y+720))
            frame=frame.resize(size,Image.Resampling.LANCZOS).convert('RGBA')
            if i==0:
                ui=hud[3 if t>64 else t//24]
                frame=Image.alpha_composite(frame,ui)
                if t>68:frame=Image.blend(frame,white,(t-68)/4)
                write(frame)
                continue
            if t<9:
                alpha=(1-(1-t/9)**3)
                frame=Image.blend(frame,Image.alpha_composite(frame,label),alpha)
            else:frame=Image.alpha_composite(frame,label)
            if t<5 and i==1:frame=Image.blend(dark,frame,(t+1)/6)
            if i==2 and t>68:frame=Image.blend(frame,white,(t-68)/4)
            write(frame)
        if i==0:
            cut(white,home,5);write(home,29);cut(home,gear,5);write(gear,28);cut(gear,dark,5)
    a,b,c=map(load,['album0','album1','album2'])
    cut(white,a,4);write(a,13);cut(a,b,3);write(b,15);cut(b,c,3);write(c,28);cut(c,dark,6)
    cut(dark,end,8);write(end,52);cut(end,dark,12)
    proc.stdin.close()
    assert proc.wait()==0
    print(name,flush=True)
