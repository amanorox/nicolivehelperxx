import React, { useState } from 'react';
import { NicoLiveComment } from '../comment';
import { NicoLiveRequest } from '../request';
import { UserManage } from '../usermanage';

interface UserManageTabProps {
  active: boolean;
}

const REFLECTION_COLORS = [
  { value: 'white', bg: 'white' },
  { value: 'red', bg: 'red' },
  { value: 'green', bg: 'green' },
  { value: 'blue', bg: 'blue' },
  { value: 'cyan', bg: 'cyan' },
  { value: 'yellow', bg: 'yellow' },
  { value: 'purple', bg: 'purple' },
  { value: 'pink', bg: 'pink' },
  { value: 'orange', bg: 'orange' },
  { value: 'niconicowhite', bg: '#cc9' },
];

export const UserManageTab: React.FC<UserManageTabProps> = ({ active }) => {
  const [newUserId, setNewUserId] = useState('');
  const [newKotehan, setNewKotehan] = useState('');
  const [newReflectionType, setNewReflectionType] = useState('0');
  const [newDisplayName, setNewDisplayName] = useState('');

  const [editing, setEditing] = useState<{
    userId: string;
    field: 'kotehan' | 'display_name';
    value: string;
  } | null>(null);

  const users = UserManage.collectUser();

  const handleAddUser = () => {
    const ok = UserManage.addUser(newUserId, newKotehan, newReflectionType, newDisplayName);
    if (ok) {
      setNewUserId('');
      setNewKotehan('');
      setNewDisplayName('');
    }
  };

  const commitEdit = () => {
    if (!editing) return;
    const val = editing.value.trim();
    if (editing.field === 'kotehan') {
      NicoLiveComment.setKotehan(editing.userId, val);
    } else {
      UserManage.updateDisplayName(editing.userId, val);
    }
    setEditing(null);
  };

  return (
    <div className={`tab-pane ${active ? 'active' : ''}`} id="tab-user-manage" role="tabpanel">
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-1.5 flex-wrap px-2 py-0.5 bg-white border-b border-slate-200/80 shrink-0">
          <input
            id="add-user-id"
            type="text"
            className="field-input h-6 w-28"
            placeholder="ユーザーID"
            value={newUserId}
            onChange={(ev) => setNewUserId(ev.target.value)}
          />
          <input
            id="add-kotehan"
            type="text"
            className="field-input h-6 w-28"
            placeholder="コテハン"
            value={newKotehan}
            onChange={(ev) => setNewKotehan(ev.target.value)}
          />
          <select
            id="add-reflection-type"
            className="field-select h-6"
            value={newReflectionType}
            onChange={(ev) => setNewReflectionType(ev.target.value)}
          >
            <option value="0">なし</option>
            <option value="1">運営コメント</option>
          </select>
          <input
            id="add-display-name"
            type="text"
            className="field-input h-6 flex-1 min-w-[90px]"
            placeholder="表示名"
            value={newDisplayName}
            onChange={(ev) => setNewDisplayName(ev.target.value)}
          />
          <button
            id="btn-add-user"
            type="button"
            className="btn btn-xs btn-primary"
            onClick={handleAddUser}
          >
            追加
          </button>
        </div>

        <div id="tab-user-manage-body" className="flex1 bg-white overflow-auto">
          <table className="w-full border-collapse text-[9pt]">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 text-[9pt]">
              <tr>
                <th className="px-2 py-1.5 text-left font-semibold">ユーザーID</th>
                <th className="px-2 py-1.5 text-left font-semibold">コテハン</th>
                <th className="px-2 py-1.5 text-right font-semibold">リクエスト回数</th>
                <th className="px-2 py-1.5 text-left font-semibold">リフレクション</th>
                <th className="px-2 py-1.5 text-left font-semibold">色</th>
                <th className="px-2 py-1.5 text-left font-semibold">表示名</th>
                <th className="px-2 py-1.5 w-8" />
              </tr>
            </thead>
            <tbody id="tbl-user-management" className="divide-y divide-slate-100">
              {users.map((user) => {
                const kotehan = NicoLiveComment.namemap[user]?.name || '';
                const reqCount = NicoLiveRequest.counter[user] || 0;
                const reflectionType = String(NicoLiveComment.reflectionmap[user]?.type ?? 0);
                const reflectionColor = NicoLiveComment.reflectionmap[user]?.color || 'cyan';
                const displayName = NicoLiveComment.reflectionmap[user]?.name || '';
                const colorBg = reflectionColor === 'niconicowhite' ? '#cc9' : reflectionColor;

                const isEditingKotehan =
                  editing?.userId === user && editing.field === 'kotehan';
                const isEditingDisplayName =
                  editing?.userId === user && editing.field === 'display_name';

                return (
                  <tr key={user} className="um-row hover:bg-blue-50/50 transition-colors">
                    <td className="um-user_id px-2 py-1.5 text-slate-500 font-mono text-[9pt] max-w-[8em] whitespace-nowrap overflow-hidden text-ellipsis">
                      {user}
                    </td>
                    <td
                      className="um-kotehan px-2 py-1.5 text-slate-800 font-medium cursor-text"
                      onDoubleClick={(ev) => {
                        ev.stopPropagation();
                        setEditing({ userId: user, field: 'kotehan', value: kotehan });
                      }}
                    >
                      {isEditingKotehan ? (
                        <input
                          className="thVal"
                          type="text"
                          autoFocus
                          value={editing.value}
                          onChange={(ev) => setEditing({ ...editing, value: ev.target.value })}
                          onBlur={commitEdit}
                          onKeyDown={(ev) => {
                            if (ev.key === 'Enter') commitEdit();
                            if (ev.key === 'Escape') setEditing(null);
                          }}
                        />
                      ) : (
                        kotehan
                      )}
                    </td>
                    <td className="um-request_num px-2 py-1.5 text-right tabular-nums text-slate-600">
                      {reqCount}回
                    </td>
                    <td className="px-2 py-1">
                      <select
                        className="um-reflection_type field-select h-6 text-[9pt]"
                        value={reflectionType}
                        onChange={(ev) =>
                          void UserManage.changeReflectionType(
                            user,
                            ev.target.value,
                            reflectionColor
                          )
                        }
                      >
                        <option value="0">なし</option>
                        <option value="1">運営コメント</option>
                      </select>
                    </td>
                    <td className="px-2 py-1">
                      <select
                        className="um-reflection_color h-6 rounded border border-slate-200 px-1 text-[9pt] w-16"
                        style={{ backgroundColor: colorBg }}
                        value={reflectionColor}
                        onChange={(ev) => UserManage.changeReflectionColor(user, ev.target.value)}
                      >
                        {REFLECTION_COLORS.map((c) => (
                          <option
                            key={c.value}
                            style={{ backgroundColor: c.bg }}
                            value={c.value}
                          >
                            {c.value}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td
                      className="um-display_name px-2 py-1.5 text-slate-700 cursor-text"
                      onDoubleClick={(ev) => {
                        ev.stopPropagation();
                        setEditing({ userId: user, field: 'display_name', value: displayName });
                      }}
                    >
                      {isEditingDisplayName ? (
                        <input
                          className="thVal"
                          type="text"
                          autoFocus
                          value={editing.value}
                          onChange={(ev) => setEditing({ ...editing, value: ev.target.value })}
                          onBlur={commitEdit}
                          onKeyDown={(ev) => {
                            if (ev.key === 'Enter') commitEdit();
                            if (ev.key === 'Escape') setEditing(null);
                          }}
                        />
                      ) : (
                        displayName
                      )}
                    </td>
                    <td
                      className="um-btn-remove px-2 py-1.5 text-center"
                      title="設定を削除"
                      onClick={() => UserManage.removeUser(user)}
                    >
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded text-rose-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer transition-colors">
                        <svg
                          className="w-3.5 h-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.25"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
