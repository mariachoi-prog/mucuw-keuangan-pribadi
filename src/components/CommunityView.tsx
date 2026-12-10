import {
  ArrowBigUp,
  CheckCircle2,
  Coins,
  Heart,
  Lightbulb,
  MessageSquare,
  Pin,
  Send,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CommunityPost, WorkspaceData } from '../types/tracker';
import { getTodayYMD } from '../utils/format';
import { PawPrintIcon } from './PawAccent';

interface CommunityViewProps {
  workspace: WorkspaceData;
  userLevel: number;
  onJoinOrCheckInChallenge: () => void;
  onAddPost: (channel: CommunityPost['channel'], content: string, userLevel: number) => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string, userLevel: number) => void;
  onToggleFeatureVote: (featureId: string) => void;
  onAddFeatureRequest: (title: string, description: string) => void;
}

export function CommunityView({
  workspace,
  userLevel,
  onJoinOrCheckInChallenge,
  onAddPost,
  onToggleLike,
  onAddComment,
  onToggleFeatureVote,
  onAddFeatureRequest,
}: CommunityViewProps) {
  const [channel, setChannel] = useState<'global' | 'keluarga' | 'berita'>('global');
  const [composerText, setComposerText] = useState('');
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [featTitle, setFeatTitle] = useState('');
  const [featDesc, setFeatDesc] = useState('');

  const today = getTodayYMD();
  const checkedInToday = workspace.challengeCheckIns.includes(today);

  const visiblePosts = useMemo(() => {
    return workspace.communityPosts
      .filter((p) => p.channel === channel)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [channel, workspace.communityPosts]);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerText.trim()) return;
    onAddPost(channel, composerText, userLevel);
    setComposerText('');
  };

  const handleReply = (postId: string) => {
    if (!replyText.trim()) return;
    onAddComment(postId, replyText, userLevel);
    setReplyText('');
    setReplyOpenId(null);
  };

  return (
    <div className="space-y-4 pb-4">
      {/* Tab Kategori: Global, Keluarga/Household, Berita */}
      <section className="rounded-3xl glossy-card p-1.5">
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'global', label: 'Global' },
              { id: 'keluarga', label: 'Household' },
              { id: 'berita', label: 'Berita' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setChannel(t.id)}
              className={`min-h-[40px] px-2 rounded-2xl text-xs font-semibold whitespace-nowrap truncate transition-all ${
                channel === t.id
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* Banner Gamifikasi / Mini-Game Duel Dompet */}
      <section className="rounded-2xl bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 dark:from-amber-950/60 dark:via-slate-900 dark:to-orange-950/40 border border-amber-200/80 dark:border-amber-900/60 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Trophy className="w-5 h-5" />
            </span>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Duel Dompet: Tantangan Hemat Mingguan
                </h2>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                  <Coins className="w-3.5 h-3.5" />
                  {workspace.challengeCoins} Koin
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                Catat pengeluaran di bawah batas harian dan check-in setiap hari untuk mengumpulkan koin tantangan ({workspace.challengeCheckIns.length}/7 hari).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onJoinOrCheckInChallenge}
            disabled={workspace.challengeJoined && checkedInToday}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors ${
              workspace.challengeJoined && checkedInToday
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 cursor-default'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            {workspace.challengeJoined && checkedInToday ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Check-in Hari Ini Beres</span>
              </>
            ) : workspace.challengeJoined ? (
              <span>Check-in Hari Ini (+15 Koin)</span>
            ) : (
              <span>Ikut Duel Dompet (+25 Koin)</span>
            )}
          </button>
        </div>
      </section>

      {/* Input Cepat Postingan */}
      <section className="rounded-3xl glossy-card p-4">
        <form onSubmit={handlePublish} className="space-y-2.5">
          <textarea
            rows={2}
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            placeholder={
              channel === 'keluarga'
                ? 'Tulis catatan belanja atau diskusi keluarga di ruang ini...'
                : 'Bagikan pencapaian, tanya sesuatu, atau tulis tips...'
            }
            className="w-full p-3 rounded-2xl bg-sky-50/50 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-pink-400"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Posting ke tab <strong className="text-slate-700 dark:text-slate-200">{channel === 'keluarga' ? 'Keluarga' : channel === 'berita' ? 'Berita' : 'Global'}</strong>
            </span>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-pink-500/20 transition-all"
            >
              <PawPrintIcon className="w-3.5 h-3.5 text-white" />
              <Send className="w-3.5 h-3.5" />
              <span>Kirim</span>
            </button>
          </div>
        </form>
      </section>

      {/* Feed Postingan */}
      {visiblePosts.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center space-y-1.5">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Belum ada kiriman di saluran ini
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mulai diskusi atau bagikan pencapaian pertamamu di kolom di atas.
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {visiblePosts.map((post) => (
            <article
              key={post.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {post.author}
                    </span>
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md tabular-nums">
                      Lvl. {post.level} · {post.badgeTitle}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {post.createdAt}
                  </p>
                </div>

                {post.pinned && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                    <Pin className="w-3.5 h-3.5" />
                    <span>Disematkan</span>
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {post.content}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onToggleLike(post.id)}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                    post.likedByMe
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-500 dark:text-slate-400 hover:text-rose-600'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${post.likedByMe ? 'fill-current' : ''}`} />
                  <span className="tabular-nums">{post.likes}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReplyOpenId(replyOpenId === post.id ? null : post.id)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-blue-600"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span className="tabular-nums">{post.comments.length} Komentar</span>
                </button>
              </div>

              {post.comments.length > 0 && (
                <div className="pl-3 border-l border-slate-200 dark:border-slate-700 space-y-2">
                  {post.comments.map((c) => (
                    <div key={c.id} className="text-xs space-y-0.5">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {c.author} · Lvl. {c.level}{' '}
                        <span className="font-normal text-slate-400">· {c.createdAt}</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">{c.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {replyOpenId === post.id && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Tulis balasan..."
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleReply(post.id)}
                    className="px-3.5 h-10 rounded-xl bg-blue-600 text-white text-xs font-semibold"
                  >
                    Balas
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Papan Voting Usulan Fitur Komunitas */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Lightbulb className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Papan Voting Usulan Fitur Komunitas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Beri suara pada fitur favoritmu atau usulkan ide baru — seluruh fitur gratis untuk semua pengguna
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!featTitle.trim()) return;
            onAddFeatureRequest(featTitle, featDesc);
            setFeatTitle('');
            setFeatDesc('');
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2"
        >
          <input
            type="text"
            value={featTitle}
            onChange={(e) => setFeatTitle(e.target.value)}
            placeholder="Usulkan fitur baru (cth: Pengingat bayar kos)..."
            className="sm:col-span-5 h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
          <input
            type="text"
            value={featDesc}
            onChange={(e) => setFeatDesc(e.target.value)}
            placeholder="Penjelasan singkat (opsional)"
            className="sm:col-span-5 h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
          <button
            type="submit"
            className="sm:col-span-2 h-10 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
          >
            Usulkan
          </button>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {[...workspace.featureRequests]
            .sort((a, b) => b.votes - a.votes)
            .map((item) => (
              <div
                key={item.id}
                className="p-3.5 flex items-center justify-between gap-3 bg-white dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.description} · Diusulkan oleh {item.author}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleFeatureVote(item.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                    item.votedByMe
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <ArrowBigUp className={`w-4 h-4 ${item.votedByMe ? 'fill-current' : ''}`} />
                  <span className="tabular-nums">{item.votes}</span>
                </button>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
