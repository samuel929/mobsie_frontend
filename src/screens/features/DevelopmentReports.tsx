import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../auth/AuthContext';
import { Card, SectionTitle } from '../../components/ui';
import { ApiError, apiData } from '../../services/api/client';
import { colors } from '../../theme';

const marks = {
  '✓': { label: 'Exceeds expectations', ink: '#205c38', background: '#e5f5eb' },
  O: { label: 'Age-appropriate', ink: '#2f497d', background: '#edf1fb' },
  X: { label: 'Needs assistance', ink: '#873e19', background: '#fff0e6' },
};
type Mark = keyof typeof marks;
const reportTerms = [2, 4] as const;
type Report = {
  year: number;
  term: number;
  band: string;
  ratings: Partial<Record<string, Mark>>;
  groups: { title: string; skills: { id: string; label: string }[] }[];
  teacherName: string;
  daysAbsent: number | null;
  comments: string;
};

function reportError(error: unknown) {
  if (!(error instanceof ApiError)) return 'Couldn’t load development reports.';
  if (error.status === 401) return 'Your session has expired. Sign in again to see reports.';
  if (error.status === 404) return 'Development reports are unavailable on the connected server (404).';
  if (error.status === 0) return 'Couldn’t reach the school server. Check your connection and try again.';
  return `Couldn’t load development reports (${error.status}).`;
}

export function DevelopmentReports({ studentId, refreshCount }: { studentId: string; refreshCount: number }) {
  const { token } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [selection, setSelection] = useState<{ year: number; term: number }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!token) {
      setReports([]);
      setLoading(false);
      setError('Sign in to see development reports.');
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    apiData<Report[]>(`/mobile/development-reports?studentId=${encodeURIComponent(studentId)}`, {
      token, cacheTtlMs: 0, forceRefresh: true,
    }).then((result) => {
      if (!Array.isArray(result)) throw new Error('Unexpected report response');
      if (active) setReports(result.filter(({ term }) => term === 2 || term === 4));
    }).catch((error: unknown) => {
      if (active) setError(reportError(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [token, studentId, reload, refreshCount]));

  const currentYear = Math.max(2027, new Date().getFullYear());
  const years = [...new Set([currentYear, ...reports.map(({ year }) => year)])].sort((a, b) => b - a);
  const year = selection?.year ?? reports[0]?.year ?? currentYear;
  const term = selection?.term ?? reports[0]?.term ?? 2;
  const report = reports.find((item) => item.year === year && item.term === term);

  return (
    <>
      <SectionTitle title="Child Development Report Card" />
      <Card style={styles.card}>
        {years.length > 1 && (
          <View style={styles.options}>
            {years.map((value) => (
              <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === year }}
                onPress={() => setSelection({ year: value, term })} style={[styles.option, value === year && styles.selected]}>
                <Text style={[styles.optionText, value === year && styles.selectedText]}>{value}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <View style={styles.options}>
          {reportTerms.map((value) => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === term }}
              onPress={() => setSelection({ year, term: value })} style={[styles.option, value === term && styles.selected]}>
              <Text style={[styles.optionText, value === term && styles.selectedText]}>Term {value}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.title}>Term {term} · {year}</Text>
        {loading ? <ActivityIndicator color={colors.green} /> : error ? (
          <Pressable accessibilityRole="button" onPress={() => setReload((value) => value + 1)}>
            <Text style={styles.body}>{error} Tap to retry.</Text>
          </Pressable>
        ) : report ? (
          <>
            <Text style={styles.body}>{report.band} · {report.teacherName}</Text>
            {report.daysAbsent !== null && <Text style={styles.body}>Days absent {report.daysAbsent}</Text>}
            <View style={styles.legend}>
              {(Object.keys(marks) as Mark[]).map((mark) => (
                <Text key={mark} style={[styles.badge, { color: marks[mark].ink, backgroundColor: marks[mark].background }]}>
                  {mark} {marks[mark].label}
                </Text>
              ))}
            </View>
            {report.groups.map((group) => (
              <View key={group.title} style={styles.group}>
                <Text style={styles.groupTitle}>{group.title}</Text>
                {group.skills.map((skill) => {
                  const mark = report.ratings[skill.id];
                  const appearance = mark ? marks[mark] : undefined;
                  return (
                    <View key={skill.id} style={styles.skill}>
                      <Text style={styles.skillText}>{skill.label}</Text>
                      <Text accessibilityLabel={appearance?.label ?? 'Unobserved'} style={[
                        styles.badge, styles.mark,
                        appearance && { color: appearance.ink, backgroundColor: appearance.background },
                      ]}>{mark ?? '—'}</Text>
                    </View>
                  );
                })}
              </View>
            ))}
            {!!report.comments && (
              <View style={styles.comment}>
                <Text style={styles.title}>Teacher’s comments</Text>
                <Text style={styles.body}>{report.comments}</Text>
              </View>
            )}
          </>
        ) : <Text style={styles.body}>Results for this term are pending.</Text>}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  options: { flexDirection: 'row', gap: 5, flexWrap: 'wrap' },
  option: { flexGrow: 1, paddingHorizontal: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: '#eef5f0', alignItems: 'center' },
  optionText: { color: '#254c40', fontSize: 13, fontWeight: '700' },
  selected: { backgroundColor: '#215348' },
  selectedText: { color: '#fff' },
  title: { color: '#183f3a', fontWeight: '800', fontSize: 17 },
  body: { color: '#45645a', lineHeight: 21 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { paddingVertical: 5, paddingHorizontal: 8, borderRadius: 10, fontSize: 12, fontWeight: '700', overflow: 'hidden' },
  group: { borderWidth: 1, borderColor: '#dbe6e0', borderRadius: 12, overflow: 'hidden' },
  groupTitle: { color: '#254c40', backgroundColor: '#eff6f2', padding: 10, fontWeight: '800' },
  skill: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#dbe6e0' },
  skillText: { flex: 1, color: '#183f3a', lineHeight: 20 },
  mark: { minWidth: 32, textAlign: 'center', fontSize: 15, backgroundColor: '#f1f4f2', color: '#45645a' },
  comment: { padding: 12, borderRadius: 12, backgroundColor: '#eff6f2', gap: 4 },
});
