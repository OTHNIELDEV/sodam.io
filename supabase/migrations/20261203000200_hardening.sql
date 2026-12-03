-- =============================================================================
-- 보안 강화 (Supabase Security Advisor 반영, 2026-12-03 원격 프로젝트 최초 적용 시)
--   1) 트리거 함수 search_path 고정 (0011_function_search_path_mutable)
--   2) SECURITY DEFINER 함수의 /rest/v1/rpc 노출 최소화 (0028, 0029)
--      - 트리거 함수: 실행 시점에 EXECUTE 권한을 검사하지 않으므로 모든 클라이언트 역할에서 회수
--      - RLS 헬퍼: 정책은 요청 역할 권한으로 평가되므로 authenticated 에는 남기고 anon 에서만 회수
--        (anon 대상 정책은 markets·waitlist 뿐이며 함수를 호출하지 않는다)
--      - 앱이 직접 부르는 RPC(my_entitlements, received_likes_count)는 authenticated 만
-- moderation_queue 의 'RLS 정책 없음'은 의도된 상태(클라이언트 접근 금지)라 그대로 둔다.
-- =============================================================================

alter function public.forbid_mutation()       set search_path = '';
alter function public.touch_updated_at()      set search_path = '';
alter function public.profiles_adult_only()   set search_path = '';
alter function public.reports_guard()         set search_path = '';
alter function public.guard_client_columns()  set search_path = '';

-- 트리거 전용 함수
revoke execute on function public.handle_new_auth_user()     from public, anon, authenticated;
revoke execute on function public.handle_like()              from public, anon, authenticated;
revoke execute on function public.bump_conversation()        from public, anon, authenticated;
revoke execute on function public.handle_block()             from public, anon, authenticated;
revoke execute on function public.enqueue_report()           from public, anon, authenticated;
revoke execute on function public.reports_capture_snapshot() from public, anon, authenticated;
revoke execute on function public.consume_opener()           from public, anon, authenticated;
revoke execute on function public.guard_client_columns()     from public, anon, authenticated;
revoke execute on function public.forbid_mutation()          from public, anon, authenticated;
revoke execute on function public.touch_updated_at()         from public, anon, authenticated;
revoke execute on function public.profiles_adult_only()      from public, anon, authenticated;
revoke execute on function public.reports_guard()            from public, anon, authenticated;

-- RLS 헬퍼·요금제 함수: 로그인 사용자만
revoke execute on function public.is_enabled_market(text)              from public, anon;
revoke execute on function public.is_verified_active(uuid)             from public, anon;
revoke execute on function public.is_blocked_between(uuid, uuid)       from public, anon;
revoke execute on function public.is_match_member(uuid)                from public, anon;
revoke execute on function public.is_conversation_member(uuid)         from public, anon;
revoke execute on function public.can_send_in_conversation(uuid)       from public, anon;
revoke execute on function public.current_plan(uuid)                   from public, anon;
revoke execute on function public.daily_pick_quota(uuid)               from public, anon;
revoke execute on function public.my_entitlements()                    from public, anon;
revoke execute on function public.received_likes_count()               from public, anon;

grant execute on function public.is_enabled_market(text)        to authenticated;
grant execute on function public.is_verified_active(uuid)       to authenticated;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;
grant execute on function public.is_match_member(uuid)          to authenticated;
grant execute on function public.is_conversation_member(uuid)   to authenticated;
grant execute on function public.can_send_in_conversation(uuid) to authenticated;
grant execute on function public.current_plan(uuid)             to authenticated;
grant execute on function public.daily_pick_quota(uuid)         to authenticated;
