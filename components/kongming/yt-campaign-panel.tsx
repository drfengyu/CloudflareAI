"use client";

import { useEffect, useState } from "react";
import { faceForProfile, type GameData } from "@/lib/kongming/data";
import {
  YT_ARCS,
  YT_CHAPTERS,
  YT_IDENTITIES,
  YT_IDENTITY_MAP,
  YT_RANKS,
  ytCreateCampaign,
  ytGradeOf,
  ytGradeStatus,
  ytHeroAttributes,
  ytOpenChaptersDone,
  ytProgressLabel,
  ytRankIndex,
  ytRankOf,
  type YtCampaignState,
  type YtIdentityId,
} from "@/lib/kongming/yt-campaign";
import {
  SEASON_TIERS,
  seasonRecordText,
  seasonRewardItemsText,
  ytSeasonTier,
  type SeasonSettlementRecord,
} from "@/lib/kongming/activity-season";
import game from "./kongming-game.module.css";
import styles from "./yt-campaign-panel.module.css";

export interface YtCampaignPanelProps {
  data: GameData;
  campaign: YtCampaignState | null;
  seasonId: string;
  seasonActive: boolean;
  seasonClosedText: string;
  windowText: string;
  /** 上一期黄巾赛季结算记录（统一赛季：到期发档位奖励并清档）。 */
  seasonSettled?: SeasonSettlementRecord | null;
  onStartNew: (draft: YtCampaignState) => void;
  onContinue: () => void;
  onExit: () => void;
  onRestart: (draft: YtCampaignState) => void;
  onDraftChange?: (draft: YtCampaignState | null) => void;
  /** 主角评级升阶（需战役进行中，满足条件后消耗碎片与道具）。 */
  onAscendGrade?: () => void;
  heroLevel?: number;
  itemCounts?: Record<string, number>;
}

function rollDraft(seasonId: string, data: GameData): YtCampaignState {
  return ytCreateCampaign(seasonId, undefined, Math.random, (name) => data.characters.has(name));
}

function FaceBadge({ profile, name }: { profile: string; name: string }) {
  const src = faceForProfile(profile);
  return src
    ? <img className={styles.face} src={src} alt={name} />
    : <span className={styles.faceFallback}>{name.slice(0, 1)}</span>;
}

function StatBars({ attrs }: { attrs: [number, number, number] }) {
  const rows: { label: string; value: number }[] = [
    { label: "武力", value: attrs[0] },
    { label: "智力", value: attrs[1] },
    { label: "速度", value: attrs[2] },
  ];
  return (
    <div className={styles.bars}>
      {rows.map((row) => (
        <div key={row.label} className={styles.barRow}>
          <span>{row.label}</span>
          <div className={styles.barTrack}><i style={{ width: `${Math.max(4, Math.min(100, row.value))}%` }} /></div>
          <b>{row.value}</b>
        </div>
      ))}
    </div>
  );
}

function ChapterRoute({ campaign }: { campaign: YtCampaignState }) {
  return (
    <div className={styles.route}>
      {YT_CHAPTERS.map((ch) => {
        const done = campaign.chapterRewards.includes(ch.id);
        const current = campaign.chapter === ch.id;
        const state = done ? "已完成" : current ? "当前" : ch.status === "open" ? "已开放" : "连载中";
        return (
          <div
            key={ch.id}
            className={`${styles.routeNode} ${done ? styles.routeDone : ""} ${current ? styles.routeCurrent : ""} ${ch.status !== "open" ? styles.routeSoon : ""}`}
            title={`${ch.title} · ${ch.subtitle}${ch.mainReward ? ` · 主档奖励 金${ch.mainReward.money}` : ""}`}
          >
            <small>{ch.label}</small>
            <b>{ch.label === "序幕" ? "乱世浮沉" : ch.title.replace(/^第.回 · /, "")}</b>
            <em>{state}</em>
          </div>
        );
      })}
    </div>
  );
}

function HeroCard({ data, campaign, compact = false }: { data: GameData; campaign: YtCampaignState; compact?: boolean }) {
  const def = YT_IDENTITY_MAP[campaign.identity];
  const rank = ytRankOf(campaign.rank);
  const grade = ytGradeOf(campaign.grade);
  const attrs = ytHeroAttributes(campaign);
  const portraitDef = def.portraits.find((p) => p.profile === campaign.heroPortrait && p.model === campaign.heroModel) ?? def.portraits[0];
  const faceSrc = faceForProfile(campaign.heroPortrait);
  const skills = def.skills.slice(0, 4);
  void data;
  return (
    <div className={styles.heroCard}>
      <div className={styles.portraitBox}>
        {faceSrc
          ? <img src={faceSrc} alt={campaign.heroName} />
          : <span>{campaign.heroName.slice(0, 1)}</span>}
        <i>{grade.id}</i>
      </div>
      <div className={styles.heroInfo}>
        <div className={styles.heroTitle}>
          <strong>{campaign.heroName}</strong>
          <span className={styles.identityTag}>{def.name}</span>
          <span className={styles.rankTag}>{rank.name}</span>
          <span className={styles.gradeTag}>评级 {grade.id}</span>
        </div>
        <p className={styles.heroOrigin}>{def.title} · {def.origin}</p>
        <StatBars attrs={attrs} />
        {!compact && (
          <>
            <p className={styles.talentLine}><b>天赋 · {def.talent.name}</b>{def.talent.desc}</p>
            <p className={styles.loadoutLine}>初始：{def.items.join("、")} · 计策：{skills.join("、")}</p>
          </>
        )}
      </div>
      {!compact && (
        <div className={styles.heroSide}>
          <small>当前篇章</small>
          <b>{ytProgressLabel(campaign)}</b>
          <span>赛季内有效 · 已开放章节 {ytOpenChaptersDone(campaign)}/2</span>
          <span>立绘模型：{portraitDef?.model ?? campaign.heroModel}</span>
        </div>
      )}
    </div>
  );
}

function YtSeasonRewardNotes({ current, settled }: { current?: YtCampaignState | null; settled?: SeasonSettlementRecord | null }) {
  const tiers = SEASON_TIERS.yellowTurban;
  return (
    <div>
      <div className={styles.sectionTitle}>
        <h4>赛季结算奖励 <small>本期结束按已完成章节自动发到主存档，随后清空战役进度；新赛季从序幕重开</small></h4>
      </div>
      <ul className={styles.notes}>
        {tiers.map((t) => (
          <li key={`yt-tier-${t.tier}`}>
            {t.rangeLabel} · <b>{t.label}</b>：{seasonRewardItemsText(t.money, t.items)}
          </li>
        ))}
        {current && (
          <li>
            当前进度预计档位：<b>{(() => {
              const tier = ytSeasonTier(current.chapterRewards, current.chapter, current.clearCount);
              return tier ? `${tier.label}（${seasonRewardItemsText(tier.money, tier.items)}）` : "未完成序幕（未达档位）";
            })()}</b>
          </li>
        )}
        {settled && <li>上期结算：<b>{seasonRecordText(settled)}</b></li>}
      </ul>
    </div>
  );
}

export function YtCampaignPanel({
  data,
  campaign,
  seasonId,
  seasonActive,
  seasonClosedText,
  windowText,
  seasonSettled,
  onStartNew,
  onContinue,
  onExit,
  onRestart,
  onDraftChange,
  onAscendGrade,
  heroLevel = 1,
  itemCounts = {},
}: YtCampaignPanelProps) {
  const [preview, setPreview] = useState<YtCampaignState>(() => rollDraft(seasonId, data));
  const [confirm, setConfirm] = useState<"start" | "restart" | null>(null);
  const hasCampaign = !!campaign && (campaign.active || !!campaign.snapshot);
  const inCampaign = !!campaign?.active;

  // 面板展示的随机身份/姓名/三围就是即将入世的那一份；键盘 J 由主引擎直接取用。
  useEffect(() => {
    if (hasCampaign) {
      setConfirm(null);
      onDraftChange?.(null);
      return;
    }
    onDraftChange?.(preview);
    return () => onDraftChange?.(null);
  }, [hasCampaign, onDraftChange, preview]);

  const identityCards = (
    <div className={styles.identityGrid}>
      {YT_IDENTITIES.map((def) => {
        const activeId: YtIdentityId | null = campaign?.identity ?? preview.identity;
        return (
          <div key={def.id} className={`${styles.identityCard} ${activeId === def.id ? styles.identityOn : ""}`}>
            <header>
              <b>{def.name}</b>
              <em>{def.origin}</em>
            </header>
            <p>{def.intro}</p>
            <div className={styles.identityMeta}>
              <span>武 {def.ranges.str[0]}–{def.ranges.str[1]}</span>
              <span>智 {def.ranges.ler[0]}–{def.ranges.ler[1]}</span>
              <span>速 {def.ranges.spd[0]}–{def.ranges.spd[1]}</span>
            </div>
            <small><b>{def.talent.name}</b>：{def.talent.desc}</small>
            <small>初始：{def.items.join(" / ")}</small>
            <small>{def.prologueHint}</small>
          </div>
        );
      })}
    </div>
  );

  const arcLine = YT_ARCS.map((arc) => `${arc.name}（${arc.chapters}回）`).join(" → ");

  if (!hasCampaign) {
    return (
      <div className={`${game.panelBody} ${game.towerBody} ${game.ytBody} ${styles.body}`} data-km-scroll="1">
        <div className={game.towerHero}>
          <div className={game.towerHeroIcon}>义</div>
          <div>
            <span className={styles.kicker}>限时赛季真剧情线 · 第一部《黄巾起义 · 乱世浮沉》</span>
            <h3>黄巾起义 <em>乱世浮沉</em></h3>
            <p>
              中平元年，天下大乱。你只是乱世里一个无名小卒——开局随机一个 <b>B 级</b> 身份武将，
              从自己的处境入世：流民趁夜逃营、道童辞坛送符、游侠祸起北寺门、乡勇守夜楼桑村。
              一步步卷入黄巾起义，在血与火里从小人物挣出名号。
            </p>
          </div>
        </div>

        <div className={styles.previewWrap}>
          <div className={styles.previewMain}>
            <div className={styles.sectionTitle}>
              <h4>随机入世武将 <small>B 级 · 武力与智力均低于 100 · 基础属性随机</small></h4>
              <button
                type="button"
                className={game.ytLeaveBtn}
                onClick={() => setPreview(rollDraft(seasonId, data))}
                disabled={!seasonActive}
              >
                重掷
              </button>
            </div>
            <HeroCard data={data} campaign={preview} />
          </div>
          <div className={styles.previewSide}>
            <div className={styles.sectionTitle}><h4>乱世开局 <small>{seasonActive ? "四身份随机池全开放" : seasonClosedText}</small></h4></div>
            <ul className={styles.notes}>
              <li>四身份各自拥有<b>专属序幕图与脱身战</b>，汇入涿郡楼桑村主线。</li>
              <li>战役独立存档，<b>不动你主档的队伍与进度</b>；主档章节奖励只在首次通关时发回主档。</li>
              <li><b>赛季内不设首通限制、可随时续玩</b>：中途离开保留进度，战败兵力回满原地重来；<b>赛季结束按已完成章节发放档位奖励并清空战役进度，新赛季从序幕重开</b>。</li>
              <li>长线五部十八回：{arcLine}；跨赛季进度不继承，上期奖励直接发到主存档。</li>
            </ul>
            <YtSeasonRewardNotes settled={seasonSettled} />
          </div>
        </div>

        <div className={styles.sectionTitle}><h4>四大身份 <small>创建时从四个身份中随机 1 个</small></h4></div>
        {identityCards}

        {confirm === "start" ? (
          <div className={styles.confirmBox}>
            <p>确认以 <b>{YT_IDENTITY_MAP[preview.identity].name}「{preview.heroName}」</b>（{ytGradeOf(preview.grade).id} 级 · 武 {ytHeroAttributes(preview)[0]} / 智 {ytHeroAttributes(preview)[1]} / 速 {ytHeroAttributes(preview)[2]}）入世？本局身份锁定。</p>
            <div className={styles.actions}>
              <button type="button" className={game.towerStartBtn} onClick={() => onStartNew(preview)}>
                确认入世
              </button>
              <button type="button" className={game.ytLeaveBtn} onClick={() => setConfirm(null)}>再想想</button>
            </div>
          </div>
        ) : (
          <div className={styles.confirmBox}>
            <div className={styles.actions}>
              <button
                type="button"
                className={game.towerStartBtn}
                onClick={() => setConfirm("start")}
                disabled={!seasonActive}
              >
                确认入世 <b>J</b>
              </button>
            </div>
            <span className={game.towerHint}>
              {seasonActive ? `活动开启中 · ${windowText}（统一赛季：结束按章节结算发奖并清档，新赛季重开）` : `黄巾起义${seasonClosedText} · 开启时间：${windowText}（本期结束后自动结算发奖并清档）`}
            </span>
          </div>
        )}
      </div>
    );
  }

  const activeCampaign = campaign!;
  const rankDef = ytRankOf(activeCampaign.rank);
  const gradeDef = ytGradeOf(activeCampaign.grade);
  const nextRankDef = YT_RANKS[ytRankIndex(rankDef.id) + 1] ?? null;
  const gradeState = inCampaign ? ytGradeStatus(activeCampaign, heroLevel, itemCounts) : null;
  return (
    <div className={`${game.panelBody} ${game.towerBody} ${game.ytBody} ${styles.body}`} data-km-scroll="1">
      <div className={game.towerHero}>
        <div className={game.towerHeroIcon}>义</div>
        <div>
          <span className={styles.kicker}>限时赛季真剧情线 · 第一部《黄巾起义 · 乱世浮沉》</span>
          <h3>黄巾起义 <em>{inCampaign ? "战役进行中" : "暂离可续"}</em></h3>
          <p>
            {inCampaign
              ? <>你正以 <b>{YT_IDENTITY_MAP[activeCampaign.identity].name}</b>「{activeCampaign.heroName}」的身份走在乱世里。当前：<b>{ytProgressLabel(activeCampaign)}</b>。</>
              : <>战役进度已为你保留，随时可继续。当前：<b>{ytProgressLabel(activeCampaign)}</b>。</>}
          </p>
        </div>
        <div className={styles.rankMark}>
          <small>位阶 · {rankDef.name}</small>
          <strong>{gradeDef.id}</strong>
          <span>评级 {gradeDef.name}</span>
        </div>
      </div>

      <HeroCard data={data} campaign={activeCampaign} />

      <div className={styles.sectionTitle}><h4>职位特权与评级升阶 <small>职位随章节自动晋升；评级需满足条件并消耗主角碎片与道具</small></h4></div>
      <div className={styles.growthGrid}>
        <div className={styles.growthCard}>
          <header>
            <b>职位 · {rankDef.name}</b>
            <em>主角三围各 +{rankDef.bonus}</em>
          </header>
          <p className={styles.privilegeLine}><b>当前特权：</b>{rankDef.privilege}</p>
          <small>{rankDef.desc}</small>
          <small>
            {nextRankDef
              ? `下一职位：${nextRankDef.name} · ${nextRankDef.privilege}`
              : "已达最高职位。"}
          </small>
        </div>
        <div className={styles.growthCard}>
          <header>
            <b>评级 · {gradeDef.name}</b>
            <em>{inCampaign ? `主角 Lv.${heroLevel}` : "战役暂离"}</em>
          </header>
          <p className={styles.privilegeLine}>{gradeDef.desc}</p>
          {inCampaign && gradeState?.next && gradeState.req ? (
            <>
              <div className={styles.gradeTarget}>
                升阶目标：<b>{gradeState.next.name}</b> · {gradeState.next.desc}
              </div>
              <ul className={styles.gradeReqs}>
                {gradeState.conditions.map((c, i) => (
                  <li key={`${c.key}-${i}`} className={c.ok ? styles.reqOk : styles.reqNo}>
                    {c.ok ? "✓" : "·"} {c.label}
                  </li>
                ))}
              </ul>
              <div className={styles.gradeActions}>
                <button
                  type="button"
                  className={game.towerStartBtn}
                  onClick={onAscendGrade}
                  disabled={!gradeState.ready || !onAscendGrade}
                >
                  {gradeState.ready ? `升阶 ${gradeState.next.id}` : "升阶条件未满足"}
                </button>
                <span>主角碎片：<b>{activeCampaign.heroShards ?? 0}</b></span>
              </div>
            </>
          ) : (
            <small>
              {inCampaign
                ? "已达最高评级，全部属性加成生效。"
                : `当前主角碎片 ${activeCampaign.heroShards ?? 0}；继续征途后可查看升阶条件并升阶。`}
            </small>
          )}
        </div>
      </div>

      <div className={styles.sectionTitle}><h4>第一部 · 黄巾起义 <small>序 + 五章 · 当前开放至第一章（第二期连载中）</small></h4></div>
      <ChapterRoute campaign={activeCampaign} />

      <div className={styles.progressRow}>
        <span>已开放章节进度：<b>{ytOpenChaptersDone(activeCampaign)}/2</b></span>
        <span>同行同伴：<b>{activeCampaign.companions.length > 0 ? activeCampaign.companions.join("、") : "暂无"}</b></span>
        <span>重开周目次数：<b>{activeCampaign.clearCount}</b></span>
      </div>

      <YtSeasonRewardNotes current={activeCampaign} settled={seasonSettled} />

      <div className={styles.sectionTitle}><h4>长线周期 <small>五部十八回 · 按部—章持续扩展</small></h4></div>
      <ol className={styles.arcList}>
        {YT_ARCS.map((arc) => (
          <li key={arc.id} className={arc.unlocked ? styles.arcOn : ""}>
            <b>第{arc.id}部 · {arc.name}</b>
            <span>{arc.era} · {arc.chapters}回</span>
            <em>{arc.unlocked ? "连载中" : "待续"}</em>
            <small>{arc.desc}</small>
          </li>
        ))}
      </ol>

      {confirm === "restart" ? (
        <div className={styles.confirmBox}>
          <p>确认重开新周目？<b>当前周目进度（{ytProgressLabel(activeCampaign)}）会清空，重新随机身份与 B 级武将</b>；{inCampaign ? "冻结的主档不受影响。" : "不会改动你的主档。"}</p>
          <div className={styles.actions}>
            <button type="button" className={game.towerStartBtn} onClick={() => { const draft = rollDraft(seasonId, data); setConfirm(null); onRestart(draft); }}>
              确认重开
            </button>
            <button type="button" className={game.ytLeaveBtn} onClick={() => setConfirm(null)}>取消</button>
          </div>
        </div>
      ) : (
        <div className={styles.actions}>
          {inCampaign ? (
            <>
              <button type="button" className={game.towerStartBtn} onClick={onExit}>
                返回主档（保留战役进度）
              </button>
              <button type="button" className={game.ytLeaveBtn} onClick={() => setConfirm("restart")}>
                重开新周目
              </button>
            </>
          ) : (
            <>
              <button type="button" className={game.towerStartBtn} onClick={onContinue}>
                继续征途 <b>J</b>
              </button>
              <button type="button" className={game.ytLeaveBtn} onClick={() => setConfirm("restart")}>
                放弃本存档 · 重开新周目
              </button>
            </>
          )}
        </div>
      )}
      <span className={game.towerHint}>
        {inCampaign
          ? "返回主档会还原进入活动前的场景与队伍；赛季内战役进度自动保存，下次点「继续」接着打；赛季结束后按章节结算发奖并清空战役进度。"
          : `继续征途会还原离开时的场景与坐标；活动窗口：${windowText}${!seasonActive ? `（${seasonClosedText}，本期结束后自动结算发奖并清档）` : "（赛季结束自动结算发奖并清档）"}`}
      </span>
    </div>
  );
}