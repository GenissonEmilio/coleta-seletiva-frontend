import { Children, isValidElement, useId, useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, useWindowDimensions,
} from 'react-native';
import { X } from 'lucide-react-native';
import type { PressableProps, StyleProp, TextInputProps, ViewStyle } from 'react-native';
import { colors, radius, shadow } from '../theme';

type ScreenProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
};

export function Screen({ title, subtitle, action, children }: ScreenProps) {
  const { width } = useWindowDimensions();
  const compact = width < 640;

  return (
    <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled">
      <View style={[styles.screenContent, compact ? styles.screenCompact : styles.screenWide]}>
        <View style={styles.screenHeader}>
          <View style={styles.screenHeading}>
            <Text accessibilityRole="header" aria-level={1} style={[styles.title, !compact && styles.titleWide]}>
              {title}
            </Text>
            {subtitle ? <Text style={styles.body}>{subtitle}</Text> : null}
          </View>
          {action ? <View style={[styles.screenAction, compact && styles.screenActionCompact]}>{action}</View> : null}
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Número de colunas das grades de cartões conforme a largura útil (mobile first). */
export function colunasGrade(largura: number) {
  return largura < 600 ? 1 : largura < 1280 ? 2 : 3;
}

type GradeProps<T> = {
  itens: T[];
  colunas: number;
  chave: (item: T) => string | number;
  render: (item: T) => ReactNode;
};

/**
 * Grade de cartões com colunas de largura igual. Linhas incompletas recebem espaços vazios,
 * então o último cartão não fica mais largo que os de cima.
 */
export function Grade<T>({ itens, colunas, chave, render }: GradeProps<T>) {
  const linhas = Array.from({ length: Math.ceil(itens.length / colunas) },
    (_, linha) => itens.slice(linha * colunas, (linha + 1) * colunas));
  return (
    <View style={styles.grade}>
      {linhas.map((linha) => (
        <View key={linha.map(chave).join('-')} style={styles.gradeLinha}>
          {linha.map((item) => <View key={chave(item)} style={styles.gradeCelula}>{render(item)}</View>)}
          {Array.from({ length: colunas - linha.length }, (_, vazio) => (
            <View key={`vazio-${vazio}`} style={styles.gradeCelula} />
          ))}
        </View>
      ))}
    </View>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

const buttonColors = {
  primary: { backgroundColor: colors.primary, borderColor: colors.primary, text: colors.surface },
  secondary: { backgroundColor: colors.surface, borderColor: colors.primary, text: colors.forest },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger, text: colors.surface },
  ghost: { backgroundColor: 'transparent', borderColor: colors.borderControl, text: colors.forest },
};

// Cor ao passar o mouse (web): mais escura no botão cheio, verde-claro nos de contorno.
const buttonHoverColors = {
  primary: { backgroundColor: colors.forest, borderColor: colors.forest },
  secondary: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  danger: { backgroundColor: '#9f2424', borderColor: '#9f2424' },
  ghost: { backgroundColor: colors.primarySoft, borderColor: colors.accent },
};

/** Transição suave de cor e posição; só existe na web, no celular não há mouse. */
export const transicao = Platform.select<ViewStyle>({
  web: { transitionDuration: '160ms', transitionProperty: 'background-color, border-color, transform, box-shadow' } as ViewStyle,
  default: {},
});

export function Button({ label, onPress, variant = 'primary', disabled, loading, accessibilityLabel, testID }: ButtonProps) {
  const { width } = useWindowDimensions();
  const estreito = width < 340;
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const unavailable = Boolean(disabled || loading);
  const { text, ...palette } = buttonColors[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-busy={Boolean(loading)}
      aria-disabled={unavailable}
      disabled={unavailable}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={testID}
      style={({ pressed }) => [
        styles.button, estreito && styles.buttonEstreito, transicao, palette, hovered && !unavailable && buttonHoverColors[variant],
        pressed && styles.pressed, unavailable && !loading && styles.disabled,
        focused && styles.buttonFocused,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={text} accessible={false} /> : null}
      <Text style={[styles.buttonLabel, estreito && styles.buttonLabelEstreito, { color: text }]}>{label}</Text>
    </Pressable>
  );
}

/** Estimativa da largura de um botão pelo rótulo (fonte 15 em negrito mais o preenchimento). */
function larguraDoBotao(rotulo: string) {
  return Math.ceil(rotulo.length * 8.4) + 38;
}

type ButtonRowProps = { children: ReactNode; /** Em telas largas, alinha os botões à direita (rodapé de diálogo). */ end?: boolean; style?: StyleProp<ViewStyle> };

/**
 * Grupo de botões. No celular, os botões da mesma linha têm largura igual e preenchem a linha; quando
 * o rótulo mais longo não cabe lado a lado, cada botão ocupa uma linha inteira. O texto nunca quebra
 * em duas linhas. Em telas largas, cada botão tem a largura do próprio texto.
 */
export function ButtonRow({ children, end, style }: ButtonRowProps) {
  const { width } = useWindowDimensions();
  const compact = width < 640;
  const itens = Children.toArray(children);
  const rotulos = itens.map((item) => (isValidElement<{ label?: string }>(item) ? item.props.label : undefined));
  const base = Math.max(0, ...rotulos.map((rotulo) => (typeof rotulo === 'string' ? larguraDoBotao(rotulo) : 0)));

  return (
    <View style={[styles.buttonRow, end && !compact && styles.buttonRowEnd, style]}>
      {itens.map((item, indice) => (compact && rotulos[indice] !== undefined && isValidElement(item)
        ? <View key={item.key ?? indice} style={{ flexGrow: 1, flexShrink: 1, flexBasis: base, minWidth: 0, maxWidth: '100%' }}>{item}</View>
        : item))}
    </View>
  );
}

function FieldLabel({ label, id, required }: { label: string; id: string; required?: boolean }) {
  return (
    <Text nativeID={id} style={styles.label}>
      {label}
      {required ? <Text aria-hidden style={styles.required}> *</Text> : null}
    </Text>
  );
}

function FieldError({ error, id }: { error: string; id: string }) {
  return <Text nativeID={id} accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>;
}

type FieldProps = TextInputProps & { label: string; required?: boolean; error?: string };

export function Field({
  label, required, error, style, multiline, onFocus, onBlur,
  accessibilityLabel, accessibilityHint, nativeID, ...props
}: FieldProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const webAccessibility = Platform.OS === 'web' ? {
    'aria-labelledby': accessibilityLabel || props['aria-label'] ? undefined : labelId,
    'aria-required': required || undefined,
    'aria-invalid': Boolean(error) || undefined,
    'aria-describedby': error ? errorId : undefined,
  } : {};
  const nativeHint = [accessibilityHint, required ? 'Campo obrigatório.' : undefined, error].filter(Boolean).join(' ');

  return (
    <View style={styles.field}>
      <FieldLabel label={label} id={labelId} required={required} />
      <TextInput
        {...props}
        {...webAccessibility}
        nativeID={nativeID ?? `${id}-input`}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={Platform.OS === 'web' ? accessibilityHint : nativeHint || undefined}
        placeholderTextColor={props.placeholderTextColor ?? colors.muted}
        multiline={multiline}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        style={[
          styles.input, multiline && styles.multiline, props.editable === false && styles.inputDisabled,
          focused && styles.inputFocused, error && styles.invalid, style,
        ]}
      />
      {error ? <FieldError error={error} id={errorId} /> : null}
    </View>
  );
}

type SelectProps<Value extends string | number> = {
  label: string;
  value: Value;
  options: readonly { label: string; value: Value }[];
  onChange: (value: Value) => void;
  required?: boolean;
  error?: string;
  disabled?: boolean;
};

export function Select<Value extends string | number>({
  label, value, options, onChange, required, error, disabled,
}: SelectProps<Value>) {
  const id = useId();
  const [focused, setFocused] = useState<Value | null>(null);
  const optionRefs = useRef(new Map<Value, ComponentRef<typeof Pressable>>());
  const selectedIndex = options.findIndex((option) => option.value === value);
  const { width } = useWindowDimensions();
  // No celular, as opções da mesma linha têm largura igual (rótulo mais longo, bolinha e margens).
  const baseOpcao = Math.max(...options.map((option) => option.label.length)) * 8.4 + 76;
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const webAccessibility = Platform.OS === 'web' ? {
    'aria-labelledby': labelId,
    'aria-required': required || undefined,
    'aria-invalid': Boolean(error) || undefined,
    'aria-describedby': error ? errorId : undefined,
  } : {};
  const nativeHint = [required ? 'Seleção obrigatória.' : undefined, error].filter(Boolean).join(' ');

  return (
    <View style={styles.field}>
      <FieldLabel label={label} id={labelId} required={required} />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        accessibilityHint={Platform.OS === 'web' ? undefined : nativeHint || undefined}
        {...webAccessibility}
        style={styles.wrap}
      >
        {options.map((option, index) => {
          const checked = index === selectedIndex;
          const select = () => { if (!checked) onChange(option.value); };
          const webKeyboard: Pick<PressableProps, 'tabIndex' | 'onKeyDown'> = Platform.OS === 'web' ? {
            tabIndex: disabled || index !== Math.max(selectedIndex, 0) ? -1 : 0,
            onKeyDown: (event) => {
              if (disabled) return;
              const key = 'key' in event && typeof event.key === 'string' ? event.key : event.nativeEvent.key;
              if (key === ' ') {
                event.preventDefault();
                select();
                return;
              }

              const forward = key === 'ArrowRight' || key === 'ArrowDown';
              const backward = key === 'ArrowLeft' || key === 'ArrowUp';
              if (!forward && !backward) return;

              event.preventDefault();
              const next = (index + (forward ? 1 : -1) + options.length) % options.length;
              const nextValue = options[next].value;
              optionRefs.current.get(nextValue)?.focus();
              if (nextValue !== value) onChange(nextValue);
            },
          } : {};

          return (
            <Pressable
              key={option.value}
              ref={(node) => {
                if (node) optionRefs.current.set(option.value, node);
                else optionRefs.current.delete(option.value);
              }}
              {...webKeyboard}
              onPress={select}
              onFocus={() => setFocused(option.value)}
              onBlur={() => setFocused(null)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              aria-checked={checked}
              aria-disabled={disabled}
              style={({ pressed }) => [
                styles.option, width < 640 && { flexGrow: 1, flexBasis: baseOpcao },
                checked && styles.optionChecked, error && styles.invalid,
                focused === option.value && styles.inputFocused, pressed && styles.pressed,
                disabled && styles.inputDisabled,
              ]}
            >
              <View style={[styles.radio, checked && styles.radioChecked]}>
                {checked ? <View style={styles.radioDot} /> : null}
              </View>
              <Text style={[styles.optionLabel, checked && styles.optionLabelChecked]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <FieldError error={error} id={errorId} /> : null}
    </View>
  );
}

type NoticeProps = {
  message: string;
  tone?: 'error' | 'success' | 'info';
  onRetry?: () => void;
};

const noticeColors = {
  error: { backgroundColor: colors.dangerSoft, text: colors.danger },
  success: { backgroundColor: colors.primarySoft, text: colors.forest },
  info: { backgroundColor: colors.infoSoft, text: colors.info },
};

export type BadgeTone = 'info' | 'warning' | 'progress' | 'success' | 'danger' | 'neutral';

const badgeColors: Record<BadgeTone, { backgroundColor: string; text: string }> = {
  info: { backgroundColor: colors.infoSoft, text: colors.info },
  warning: { backgroundColor: colors.warningSoft, text: colors.warning },
  progress: { backgroundColor: colors.primarySoft, text: colors.forest },
  success: { backgroundColor: colors.primary, text: colors.surface },
  danger: { backgroundColor: colors.dangerSoft, text: colors.danger },
  neutral: { backgroundColor: '#dfe2d8', text: '#3f4953' },
};

/** Selo curto de estado: fundo colorido com texto (a cor nunca é a única pista). */
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const { backgroundColor, text } = badgeColors[tone];
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={[styles.badgeLabel, { color: text }]}>{label}</Text>
    </View>
  );
}

export function Notice({ message, tone = 'info', onRetry }: NoticeProps) {
  const { text, backgroundColor } = noticeColors[tone];

  return (
    <View style={[styles.notice, { backgroundColor, borderColor: text }]}>
      <Text
        role={tone === 'error' ? 'alert' : 'status'}
        accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
        style={[styles.noticeMessage, { color: text }]}
      >
        {message}
      </Text>
      {onRetry ? <Button label="Tentar novamente" variant="ghost" onPress={onRetry} /> : null}
    </View>
  );
}

type EmptyStateProps = { title: string; description?: string; onRetry?: () => void };

export function EmptyState({ title, description, onRetry }: EmptyStateProps) {
  return (
    <View style={styles.empty}>
      <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
      {description ? <Text style={[styles.body, styles.centered]}>{description}</Text> : null}
      {onRetry ? <Button label="Tentar novamente" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

type SegmentedProps<Value extends string | number> = {
  label: string;
  value: Value;
  options: { label: string; value: Value }[];
  onChange: (value: Value) => void;
  disabled?: boolean;
  /** Ocupa a largura toda, com opções de largura igual (ex.: abas do formulário de acesso). */
  fill?: boolean;
};

/** Opções lado a lado numa única linha, como abas. Para poucas opções curtas. */
export function Segmented<Value extends string | number>({ label, value, options, onChange, disabled, fill }: SegmentedProps<Value>) {
  const { width } = useWindowDimensions();
  const alto = width < 640 ? styles.segmentAlto : undefined;
  return (
    <View accessibilityRole="radiogroup" aria-label={label} style={[styles.segmented, fill && styles.segmentedFill]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable key={String(option.value)} accessibilityRole="radio" aria-checked={selected}
            accessibilityLabel={option.label} disabled={disabled} onPress={() => onChange(option.value)}
            style={[styles.segment, alto, transicao, fill && styles.segmentFill, selected && styles.segmentSelected]}>
            <Text numberOfLines={1} style={[styles.segmentText, selected && styles.segmentTextSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type PaginationSummaryProps = {
  page: number;
  size: number;
  totalPages: number;
  totalElements: number;
  loading?: boolean;
  onSizeChange: (size: number) => void;
  /** Aceito para que a tela repasse as mesmas props ao resumo e ao rodapé; o resumo não troca de página. */
  onPageChange?: (page: number) => void;
};

const pageSizes = [10, 20, 50, 100];

function paginaAtual(page: number, totalPages: number) {
  return Math.min(Math.max(page, 0), Math.max(totalPages - 1, 0));
}

/** Topo da lista: total de resultados, página atual e quantos itens mostrar por página. */
export function PaginationSummary({ page, size, totalPages, totalElements, loading, onSizeChange }: PaginationSummaryProps) {
  const currentPage = paginaAtual(page, totalPages);
  const { width } = useWindowDimensions();
  const compact = width < 640;
  return (
    <View style={styles.paginationSummary}>
      <Text accessibilityLiveRegion="polite" style={styles.paginationTotal}>
        <Text style={styles.paginationNumber}>{totalElements}</Text>
        {` ${totalElements === 1 ? 'resultado' : 'resultados'}`}
        {totalPages > 1 ? ` · página ${currentPage + 1} de ${totalPages}` : ''}
      </Text>
      <View style={compact ? styles.pageSizeCompact : styles.pageSize}>
        <Text style={styles.pageSizeLabel}>Itens por página</Text>
        <Segmented label="Itens por página" value={size} disabled={loading} onChange={onSizeChange} fill={compact}
          options={pageSizes.map((value) => ({ label: String(value), value }))} />
      </View>
    </View>
  );
}

/** Aceita as mesmas props do resumo para que as telas repassem um único objeto aos dois. */
type PaginationProps = Partial<PaginationSummaryProps> & {
  page: number;
  totalPages: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
};

/** Rodapé da lista: só Anterior e Próxima. Com uma página só, não aparece. */
export function Pagination({ page, totalPages, loading, onPageChange }: PaginationProps) {
  const { width } = useWindowDimensions();
  if (totalPages <= 1) return null;
  const currentPage = paginaAtual(page, totalPages);
  const anterior = (
    <Button label="Anterior" variant="secondary" disabled={loading || currentPage === 0}
      onPress={() => onPageChange(currentPage - 1)} />
  );
  const proxima = (
    <Button label="Próxima" variant="secondary" disabled={loading || currentPage >= totalPages - 1}
      onPress={() => onPageChange(currentPage + 1)} />
  );
  const posicao = <Text style={[styles.body, styles.paginationPosicao]}>{currentPage + 1} de {totalPages}</Text>;

  // Celular: a posição em cima e os dois botões embaixo, de largura igual.
  if (width < 640) {
    return (
      <View style={styles.paginationCompact}>
        {posicao}
        <ButtonRow>{anterior}{proxima}</ButtonRow>
      </View>
    );
  }
  return <View style={styles.pagination}>{anterior}{posicao}{proxima}</View>;
}

export type Opcao = { label: string; description?: string; onPress: () => void };

type OptionsDialogProps = { visible: boolean; title: string; options: Opcao[]; onClose: () => void };

/**
 * Janela com ações extras (ex.: "Mais opções" no celular). O X no topo fecha e mantém a página;
 * escolher uma opção fecha a janela antes de executar a ação.
 */
export function OptionsDialog({ visible, title, options, onClose }: OptionsDialogProps) {
  const id = useId();
  if (!visible) return null;
  const webAccessibility = Platform.OS === 'web' ? { 'aria-labelledby': `${id}-title` } : {};
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} {...webAccessibility}>
      <View style={styles.backdrop} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={styles.dialogScroll}>
          <Card style={styles.dialog}>
            <View style={styles.optionsHeader}>
              <Text nativeID={`${id}-title`} accessibilityRole="header" style={styles.heading}>{title}</Text>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar"
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
                <X size={22} color={colors.text} />
              </Pressable>
            </View>
            {options.map((option) => (
              <Pressable key={option.label} accessibilityRole="button" accessibilityLabel={option.label}
                onPress={() => { onClose(); option.onPress(); }}
                style={({ pressed }) => [styles.menuOption, pressed && styles.pressed]}>
                <Text style={styles.menuOptionLabel}>{option.label}</Text>
                {option.description ? <Text style={styles.menuOptionDescription}>{option.description}</Text> : null}
              </Pressable>
            ))}
          </Card>
        </ScrollView>
      </View>
    </Modal>
  );
}

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  /** Rótulo do botão que fecha sem confirmar. */
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
  reasonRequired?: boolean;
  /** Falha do último envio, exibida dentro do diálogo sem perder o motivo digitado. */
  error?: string;
};

export function ConfirmDialog({ visible, ...props }: ConfirmDialogProps) {
  return visible ? <OpenConfirmDialog {...props} /> : null;
}

function OpenConfirmDialog({
  title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', destructive, loading, onConfirm, onCancel,
  reasonRequired, error,
}: Omit<ConfirmDialogProps, 'visible'>) {
  const id = useId();
  const [reason, setReason] = useState('');
  const trimmedReason = reason.trim();
  const titleId = `${id}-title`;
  const messageId = `${id}-message`;
  const webAccessibility = Platform.OS === 'web' ? {
    'aria-labelledby': titleId,
    'aria-describedby': message ? messageId : undefined,
  } : {};
  const cancel = () => { if (!loading) onCancel(); };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel} {...webAccessibility}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={styles.dialogScroll} keyboardShouldPersistTaps="handled">
          <Card style={styles.dialog}>
            <Text nativeID={titleId} accessibilityRole="header" style={styles.heading}>{title}</Text>
            {message ? <Text nativeID={messageId} style={styles.body}>{message}</Text> : null}
            {reasonRequired ? (
              <Field label="Motivo" placeholder="Explique o motivo em poucas palavras" required multiline value={reason} onChangeText={setReason} editable={!loading} />
            ) : null}
            {error ? <Notice tone="error" message={error} /> : null}
            <ButtonRow end>
              <Button label={cancelLabel} onPress={cancel} variant="ghost" disabled={loading} />
              <Button
                label={confirmLabel}
                onPress={() => {
                  if (!loading && (!reasonRequired || trimmedReason)) onConfirm(trimmedReason || undefined);
                }}
                variant={destructive ? 'danger' : 'primary'}
                loading={loading}
                disabled={reasonRequired && !trimmedReason}
              />
            </ButtonRow>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  grade: { gap: 16 },
  gradeLinha: { flexDirection: 'row', gap: 16 },
  gradeCelula: { flex: 1, minWidth: 0 },
  screenContent: { width: '100%', maxWidth: 1760, alignSelf: 'center', gap: 20, paddingBottom: 48 },
  screenCompact: { paddingHorizontal: 16, paddingTop: 24 },
  screenWide: { paddingHorizontal: 40, paddingTop: 32, gap: 24 },
  screenHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  screenHeading: { flexGrow: 1, flexBasis: 240, gap: 6 },
  screenAction: { maxWidth: '100%' },
  screenActionCompact: { width: '100%' },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.8, lineHeight: 34 },
  titleWide: { fontSize: 38, lineHeight: 44, letterSpacing: -1.2 },
  heading: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  body: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  card: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.card,
    padding: 20, gap: 14, ...shadow,
  },
  button: {
    minHeight: 46, maxWidth: '100%', paddingHorizontal: 18, paddingVertical: 10, borderWidth: 1,
    borderRadius: radius.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  // Celulares muito estreitos (dobráveis fechados): menos preenchimento para o rótulo caber numa linha.
  buttonEstreito: { paddingHorizontal: 12 },
  buttonLabelEstreito: { fontSize: 14 },
  buttonFocused: { outlineColor: colors.forest, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
  buttonLabel: { flexShrink: 1, textAlign: 'center', fontSize: 15, fontWeight: '700', letterSpacing: 0.1 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.45 },
  field: { minWidth: 0, gap: 6 },
  label: { color: colors.text, fontSize: 14, fontWeight: '700' },
  required: { color: colors.danger },
  input: {
    width: '100%', minHeight: 48, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1,
    borderColor: colors.borderControl, borderRadius: radius.control, color: colors.text, backgroundColor: colors.surface, fontSize: 16,
    // No Android, criar o contorno só ao focar apaga o recuo do texto; por isso ele já existe, transparente.
    outlineColor: 'transparent', outlineStyle: 'solid', outlineWidth: 3,
  },
  inputDisabled: { backgroundColor: colors.background, color: colors.muted },
  inputFocused: { borderColor: colors.primary, outlineColor: colors.accent },
  multiline: { minHeight: 104, textAlignVertical: 'top' },
  invalid: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 44, maxWidth: '100%', borderWidth: 1, borderColor: colors.borderControl, borderRadius: radius.control,
    backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 8,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  optionChecked: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionLabel: { color: colors.text, fontSize: 15, flexShrink: 1 },
  optionLabelChecked: { fontWeight: '700', color: colors.forest },
  radio: {
    height: 16, width: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.muted,
    alignItems: 'center', justifyContent: 'center',
  },
  radioChecked: { borderColor: colors.primary },
  radioDot: { height: 8, width: 8, borderRadius: 4, backgroundColor: colors.primary },
  notice: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', borderLeftWidth: 4,
    borderRadius: radius.control, paddingHorizontal: 16, paddingVertical: 14, gap: 8,
  },
  noticeMessage: { flexGrow: 1, flexBasis: 200, fontSize: 15, lineHeight: 22, fontWeight: '600' },
  badge: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6,
    borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4,
  },
  badgeLabel: { fontSize: 13, fontWeight: '700' },
  empty: {
    minHeight: 144, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 20,
    borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, borderRadius: radius.card, backgroundColor: colors.background,
  },
  centered: { textAlign: 'center' },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingVertical: 4 },
  paginationSummary: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12,
  },
  paginationTotal: { color: colors.muted, fontSize: 15 },
  paginationNumber: { color: colors.text, fontSize: 18, fontWeight: '800' },
  pageSize: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pageSizeCompact: { width: '100%', gap: 6 },
  paginationCompact: { gap: 10, paddingVertical: 4 },
  paginationPosicao: { textAlign: 'center' },
  pageSizeLabel: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  segmented: {
    flexDirection: 'row', padding: 3, gap: 2, borderRadius: radius.control + 2,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderControl,
  },
  segmentedFill: { alignSelf: 'stretch' },
  segmentFill: { flex: 1, minHeight: 44 },
  segment: { minWidth: 44, minHeight: 36, paddingHorizontal: 10, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  segmentAlto: { minHeight: 44 },
  segmentSelected: { backgroundColor: colors.primary },
  segmentText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  segmentTextSelected: { color: '#ffffff' },
  backdrop: { flex: 1, backgroundColor: 'rgba(20, 20, 20, 0.5)' },
  optionsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  closeButton: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.background,
  },
  menuOption: {
    gap: 4, padding: 16, borderRadius: radius.control, borderWidth: 1, borderColor: colors.borderControl,
    backgroundColor: colors.surface,
  },
  menuOptionLabel: { color: colors.forest, fontSize: 16, fontWeight: '700' },
  menuOptionDescription: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  dialogScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  dialog: { width: '100%', maxWidth: 480, gap: 16, borderRadius: radius.card, padding: 24 },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  buttonRowEnd: { justifyContent: 'flex-end' },
});
