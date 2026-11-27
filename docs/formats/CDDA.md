# 原版 CD 音轨与启动环境

来源：用户提供的 TUNTOWNA.CUE、TUNTOWNB.CUE、TunTown.conf、setting.txt。

- A 盘 55 轨：1 个 MODE1/2352 数据轨，54 个 AUDIO 轨。
- B 盘 69 轨：1 个 MODE1/2352 数据轨，68 个 AUDIO 轨。
- 两份 CUE 均在第二轨声明 00:02:00 PREGAP。
- INDEX 01 的 MM:SS:FF 是光盘扇区坐标（每秒 75 帧），并非音频播放文件的时间戳。
- `docs/validation/cd-track-index.json` 记录原 CUE 的轨道号及起始扇区；末轨长度和数据轨内容需 BIN 文件才能确认。
- 原版启动时挂载 CHS 为 C:，通过 imgmount 将两盘挂载为 E:，再执行 C:\\TunTown\\TunTown.EXE。
- DOSBox 0.74-3，386 CPU，32 MB，svga_s3，sbpro2，44100 Hz 混音。
- 简繁版本存档不互通（setting.txt）。

暂不复制光盘数据或音频。Web 音轨编号与播放时机需要跟踪原版 CD 调用，不根据 CUE 推测剧情对应关系。
