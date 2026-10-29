-- Synthetic fixture only. No real account, course source, or production import.
BEGIN;
INSERT INTO public.learn_accounts(user_id) VALUES('fixture-learner'),('fixture-other');
INSERT INTO public.learn_goals(id,user_id,objective) VALUES('local-goal','fixture-learner','本地工作台样本'),('other-goal','fixture-other','不可返回其他账号的个人目标');
COMMIT;
