#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, BytesN, Env,
};

const MAX_DEMO_PRINCIPAL: i128 = 10_000_000_000;
const INSTANCE_TTL_THRESHOLD: u32 = 17_280;
const INSTANCE_TTL_EXTEND: u32 = 120_960;
const PERSISTENT_TTL_THRESHOLD: u32 = 17_280;
const PERSISTENT_TTL_EXTEND: u32 = 518_400;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum EscrowError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    DuplicateDealId = 3,
    DealNotFound = 4,
    InvalidRoles = 5,
    InvalidAmount = 6,
    InvalidDuration = 7,
    InvalidDigest = 8,
    InvalidState = 9,
    DeadlinePassed = 10,
    DeadlineNotReached = 11,
    UnauthorizedCaller = 12,
    InvalidSplit = 13,
    NothingToClaim = 14,
    AlreadyClaimed = 15,
    AttemptMismatch = 16,
    MathOverflow = 17,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum DealState {
    Offered = 1,
    Funded = 2,
    Active = 3,
    Submitted = 4,
    Disputed = 5,
    Allocated = 6,
    Settled = 7,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealRecord {
    pub schema_version: u32,
    pub deal_id: BytesN<32>,
    pub terms_digest: BytesN<32>,
    pub client: Address,
    pub developer: Address,
    pub resolver: Address,
    pub principal: i128,
    pub offer_expiry: u64,
    pub activation_interval: u64,
    pub work_interval: u64,
    pub review_interval: u64,
    pub activation_cutoff: u64,
    pub work_due: u64,
    pub review_cutoff: u64,
    pub state: DealState,
    pub attempt_digest: Option<BytesN<32>>,
    pub outcome_digest: Option<BytesN<32>>,
    pub client_award: i128,
    pub developer_award: i128,
    pub client_claimed: bool,
    pub developer_claimed: bool,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Asset,
    Deal(BytesN<32>),
    Consumed(BytesN<32>),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealOffered {
    #[topic]
    pub deal_id: BytesN<32>,
    pub principal: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealFunded {
    #[topic]
    pub deal_id: BytesN<32>,
    pub principal: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealStarted {
    #[topic]
    pub deal_id: BytesN<32>,
    pub work_due: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealSubmitted {
    #[topic]
    pub deal_id: BytesN<32>,
    pub review_cutoff: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealApproved {
    #[topic]
    pub deal_id: BytesN<32>,
    pub developer_award: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealRefunded {
    #[topic]
    pub deal_id: BytesN<32>,
    pub client_award: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealDisputed {
    #[topic]
    pub deal_id: BytesN<32>,
    pub caller: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealResolved {
    #[topic]
    pub deal_id: BytesN<32>,
    pub total: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DealClaimed {
    #[topic]
    pub deal_id: BytesN<32>,
    pub amount: i128,
}

fn zero_digest(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[0u8; 32])
}

fn load_asset(env: &Env) -> Result<Address, EscrowError> {
    env.storage()
        .instance()
        .get(&DataKey::Asset)
        .ok_or(EscrowError::NotInitialized)
}

fn load_deal(env: &Env, deal_id: &BytesN<32>) -> Result<DealRecord, EscrowError> {
    env.storage()
        .persistent()
        .get(&DataKey::Deal(deal_id.clone()))
        .ok_or(EscrowError::DealNotFound)
}

fn save_deal(env: &Env, record: &DealRecord) {
    let key = DataKey::Deal(record.deal_id.clone());
    env.storage().persistent().set(&key, record);
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_EXTEND);
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND);
}

#[contract]
pub struct EscrowContract;

#[contractimpl]
impl EscrowContract {
    pub fn init(env: Env, asset: Address) -> Result<(), EscrowError> {
        if env.storage().instance().has(&DataKey::Asset) {
            return Err(EscrowError::AlreadyInitialized);
        }
        env.storage().instance().set(&DataKey::Asset, &asset);
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND);
        Ok(())
    }

    pub fn asset(env: Env) -> Result<Address, EscrowError> {
        load_asset(&env)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn offer(
        env: Env,
        deal_id: BytesN<32>,
        terms_digest: BytesN<32>,
        client: Address,
        developer: Address,
        resolver: Address,
        principal: i128,
        offer_duration: u64,
        activation_interval: u64,
        work_interval: u64,
        review_interval: u64,
    ) -> Result<(), EscrowError> {
        let _ = load_asset(&env)?;
        developer.require_auth();

        if env
            .storage()
            .persistent()
            .has(&DataKey::Consumed(deal_id.clone()))
        {
            return Err(EscrowError::DuplicateDealId);
        }
        if client == developer || client == resolver || developer == resolver {
            return Err(EscrowError::InvalidRoles);
        }
        if principal <= 0 || principal > MAX_DEMO_PRINCIPAL {
            return Err(EscrowError::InvalidAmount);
        }
        if offer_duration == 0
            || activation_interval == 0
            || work_interval == 0
            || review_interval == 0
        {
            return Err(EscrowError::InvalidDuration);
        }
        if terms_digest == zero_digest(&env) {
            return Err(EscrowError::InvalidDigest);
        }

        let now = env.ledger().timestamp();
        let offer_expiry = now
            .checked_add(offer_duration)
            .ok_or(EscrowError::MathOverflow)?;

        let record = DealRecord {
            schema_version: 1,
            deal_id: deal_id.clone(),
            terms_digest,
            client,
            developer,
            resolver,
            principal,
            offer_expiry,
            activation_interval,
            work_interval,
            review_interval,
            activation_cutoff: 0,
            work_due: 0,
            review_cutoff: 0,
            state: DealState::Offered,
            attempt_digest: None,
            outcome_digest: None,
            client_award: 0,
            developer_award: 0,
            client_claimed: false,
            developer_claimed: false,
        };

        let consumed_key = DataKey::Consumed(deal_id.clone());
        env.storage().persistent().set(&consumed_key, &true);
        env.storage().persistent().extend_ttl(
            &consumed_key,
            PERSISTENT_TTL_THRESHOLD,
            PERSISTENT_TTL_EXTEND,
        );
        save_deal(&env, &record);
        DealOffered { deal_id, principal }.publish(&env);
        Ok(())
    }

    pub fn fund(
        env: Env,
        deal_id: BytesN<32>,
        expected_digest: BytesN<32>,
    ) -> Result<(), EscrowError> {
        let asset = load_asset(&env)?;
        let mut record = load_deal(&env, &deal_id)?;
        record.client.require_auth();

        if record.state != DealState::Offered {
            return Err(EscrowError::InvalidState);
        }
        if record.terms_digest != expected_digest {
            return Err(EscrowError::InvalidDigest);
        }
        let now = env.ledger().timestamp();
        if now >= record.offer_expiry {
            return Err(EscrowError::DeadlinePassed);
        }

        record.activation_cutoff = now
            .checked_add(record.activation_interval)
            .ok_or(EscrowError::MathOverflow)?;
        record.state = DealState::Funded;

        let client_token = token::Client::new(&env, &asset);
        client_token.transfer(
            &record.client,
            env.current_contract_address(),
            &record.principal,
        );

        save_deal(&env, &record);
        DealFunded {
            deal_id,
            principal: record.principal,
        }
        .publish(&env);
        Ok(())
    }

    pub fn start(env: Env, deal_id: BytesN<32>) -> Result<(), EscrowError> {
        let mut record = load_deal(&env, &deal_id)?;
        record.developer.require_auth();

        if record.state != DealState::Funded {
            return Err(EscrowError::InvalidState);
        }
        let now = env.ledger().timestamp();
        if now >= record.activation_cutoff {
            return Err(EscrowError::DeadlinePassed);
        }

        record.work_due = now
            .checked_add(record.work_interval)
            .ok_or(EscrowError::MathOverflow)?;
        record.state = DealState::Active;
        save_deal(&env, &record);
        DealStarted {
            deal_id,
            work_due: record.work_due,
        }
        .publish(&env);
        Ok(())
    }

    pub fn submit(
        env: Env,
        deal_id: BytesN<32>,
        attempt_digest: BytesN<32>,
    ) -> Result<(), EscrowError> {
        let mut record = load_deal(&env, &deal_id)?;
        record.developer.require_auth();

        if record.state != DealState::Active {
            return Err(EscrowError::InvalidState);
        }
        if attempt_digest == zero_digest(&env) {
            return Err(EscrowError::InvalidDigest);
        }
        let now = env.ledger().timestamp();
        if now >= record.work_due {
            return Err(EscrowError::DeadlinePassed);
        }

        record.attempt_digest = Some(attempt_digest);
        record.review_cutoff = now
            .checked_add(record.review_interval)
            .ok_or(EscrowError::MathOverflow)?;
        record.state = DealState::Submitted;
        save_deal(&env, &record);
        DealSubmitted {
            deal_id,
            review_cutoff: record.review_cutoff,
        }
        .publish(&env);
        Ok(())
    }

    pub fn approve(
        env: Env,
        deal_id: BytesN<32>,
        expected_attempt: BytesN<32>,
    ) -> Result<(), EscrowError> {
        let mut record = load_deal(&env, &deal_id)?;
        record.client.require_auth();

        if record.state != DealState::Submitted {
            return Err(EscrowError::InvalidState);
        }
        if record.attempt_digest != Some(expected_attempt) {
            return Err(EscrowError::AttemptMismatch);
        }
        let now = env.ledger().timestamp();
        if now >= record.review_cutoff {
            return Err(EscrowError::DeadlinePassed);
        }

        record.client_award = 0;
        record.developer_award = record.principal;
        record.client_claimed = true;
        record.developer_claimed = false;
        record.state = DealState::Allocated;
        save_deal(&env, &record);
        DealApproved {
            deal_id,
            developer_award: record.developer_award,
        }
        .publish(&env);
        Ok(())
    }

    pub fn refund_expired(env: Env, deal_id: BytesN<32>) -> Result<(), EscrowError> {
        let mut record = load_deal(&env, &deal_id)?;
        let now = env.ledger().timestamp();

        let eligible = match record.state {
            DealState::Funded => now >= record.activation_cutoff,
            DealState::Active => now >= record.work_due,
            _ => return Err(EscrowError::InvalidState),
        };
        if !eligible {
            return Err(EscrowError::DeadlineNotReached);
        }

        record.client_award = record.principal;
        record.developer_award = 0;
        record.client_claimed = false;
        record.developer_claimed = true;
        record.state = DealState::Allocated;
        save_deal(&env, &record);
        DealRefunded {
            deal_id,
            client_award: record.client_award,
        }
        .publish(&env);
        Ok(())
    }

    pub fn contest(env: Env, deal_id: BytesN<32>, caller: Address) -> Result<(), EscrowError> {
        let mut record = load_deal(&env, &deal_id)?;
        caller.require_auth();

        if caller != record.client && caller != record.developer {
            return Err(EscrowError::UnauthorizedCaller);
        }
        let now = env.ledger().timestamp();
        let allowed = match record.state {
            DealState::Active => now < record.work_due,
            DealState::Submitted => true,
            _ => false,
        };
        if !allowed {
            return Err(EscrowError::InvalidState);
        }

        record.state = DealState::Disputed;
        save_deal(&env, &record);
        DealDisputed { deal_id, caller }.publish(&env);
        Ok(())
    }

    pub fn resolve(
        env: Env,
        deal_id: BytesN<32>,
        reason_digest: BytesN<32>,
        client_award: i128,
        developer_award: i128,
    ) -> Result<(), EscrowError> {
        let mut record = load_deal(&env, &deal_id)?;
        record.resolver.require_auth();

        if record.state != DealState::Disputed {
            return Err(EscrowError::InvalidState);
        }
        if reason_digest == zero_digest(&env) {
            return Err(EscrowError::InvalidDigest);
        }
        if client_award < 0 || developer_award < 0 {
            return Err(EscrowError::InvalidSplit);
        }
        let sum = client_award
            .checked_add(developer_award)
            .ok_or(EscrowError::MathOverflow)?;
        if sum != record.principal {
            return Err(EscrowError::InvalidSplit);
        }

        record.outcome_digest = Some(reason_digest);
        record.client_award = client_award;
        record.developer_award = developer_award;
        record.client_claimed = client_award == 0;
        record.developer_claimed = developer_award == 0;
        record.state = DealState::Allocated;
        save_deal(&env, &record);
        DealResolved {
            deal_id,
            total: sum,
        }
        .publish(&env);
        Ok(())
    }

    pub fn claim(env: Env, deal_id: BytesN<32>, payee: Address) -> Result<(), EscrowError> {
        let asset = load_asset(&env)?;
        let mut record = load_deal(&env, &deal_id)?;
        payee.require_auth();

        if record.state != DealState::Allocated {
            return Err(EscrowError::InvalidState);
        }

        let amount = if payee == record.client {
            if record.client_award <= 0 {
                return Err(EscrowError::NothingToClaim);
            }
            if record.client_claimed {
                return Err(EscrowError::AlreadyClaimed);
            }
            record.client_claimed = true;
            record.client_award
        } else if payee == record.developer {
            if record.developer_award <= 0 {
                return Err(EscrowError::NothingToClaim);
            }
            if record.developer_claimed {
                return Err(EscrowError::AlreadyClaimed);
            }
            record.developer_claimed = true;
            record.developer_award
        } else {
            return Err(EscrowError::UnauthorizedCaller);
        };

        if record.client_claimed && record.developer_claimed {
            record.state = DealState::Settled;
        }
        save_deal(&env, &record);

        let token_client = token::Client::new(&env, &asset);
        token_client.transfer(&env.current_contract_address(), &payee, &amount);

        DealClaimed { deal_id, amount }.publish(&env);
        Ok(())
    }

    pub fn get(env: Env, deal_id: BytesN<32>) -> Result<DealRecord, EscrowError> {
        load_deal(&env, &deal_id)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::{Address as _, Ledger};
    use soroban_sdk::token::{Client as TokenClient, StellarAssetClient};

    fn setup() -> (
        Env,
        Address,
        Address,
        Address,
        Address,
        Address,
        EscrowContractClient<'static>,
    ) {
        let env = Env::default();
        env.mock_all_auths();
        let issuer = Address::generate(&env);
        let client = Address::generate(&env);
        let developer = Address::generate(&env);
        let resolver = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(issuer.clone());
        let asset_id = sac.address();
        let sac_admin = StellarAssetClient::new(&env, &asset_id);
        sac_admin.mint(&client, &10_000_000_000);

        let contract_id = env.register(EscrowContract, ());
        let escrow = EscrowContractClient::new(&env, &contract_id);
        escrow.init(&asset_id);
        (
            env,
            asset_id,
            client,
            developer,
            resolver,
            contract_id,
            escrow,
        )
    }

    fn digest(env: &Env, byte: u8) -> BytesN<32> {
        BytesN::from_array(env, &[byte; 32])
    }

    #[test]
    fn happy_path_offer_fund_start_submit_approve_claim() {
        let (env, asset_id, client, developer, resolver, _cid, escrow) = setup();
        let id = digest(&env, 1);
        let terms = digest(&env, 11);
        let attempt = digest(&env, 21);

        escrow.offer(
            &id,
            &terms,
            &client,
            &developer,
            &resolver,
            &6_000_000_000,
            &100,
            &100,
            &200,
            &100,
        );
        escrow.fund(&id, &terms);
        escrow.start(&id);
        escrow.submit(&id, &attempt);
        escrow.approve(&id, &attempt);
        escrow.claim(&id, &developer);

        let rec = escrow.get(&id);
        assert_eq!(rec.state, DealState::Settled);
        let tok = TokenClient::new(&env, &asset_id);
        assert_eq!(tok.balance(&developer), 6_000_000_000);
        assert_eq!(tok.balance(&client), 4_000_000_000);
        assert_eq!(
            escrow.try_claim(&id, &developer),
            Err(Ok(EscrowError::InvalidState))
        );
    }

    #[test]
    fn dispute_split_and_independent_claims() {
        let (env, asset_id, client, developer, resolver, _cid, escrow) = setup();
        let id = digest(&env, 2);
        let terms = digest(&env, 12);
        let attempt = digest(&env, 22);
        let reason = digest(&env, 32);

        escrow.offer(
            &id,
            &terms,
            &client,
            &developer,
            &resolver,
            &5_000_000_000,
            &100,
            &100,
            &200,
            &100,
        );
        escrow.fund(&id, &terms);
        escrow.start(&id);
        escrow.submit(&id, &attempt);
        escrow.contest(&id, &client);

        assert_eq!(
            escrow.try_refund_expired(&id),
            Err(Ok(EscrowError::InvalidState))
        );
        assert_eq!(
            escrow.try_resolve(&id, &reason, &2_000_000_000, &2_000_000_000),
            Err(Ok(EscrowError::InvalidSplit))
        );

        escrow.resolve(&id, &reason, &2_000_000_000, &3_000_000_000);
        escrow.claim(&id, &client);
        assert_eq!(escrow.get(&id).state, DealState::Allocated);
        escrow.claim(&id, &developer);
        assert_eq!(escrow.get(&id).state, DealState::Settled);

        let tok = TokenClient::new(&env, &asset_id);
        assert_eq!(tok.balance(&developer), 3_000_000_000);
        assert_eq!(tok.balance(&client), 7_000_000_000);
    }

    #[test]
    fn refund_expired_works_only_before_submission_and_at_cutoff() {
        let (env, asset_id, client, developer, resolver, _cid, escrow) = setup();
        let id = digest(&env, 3);
        let terms = digest(&env, 13);

        escrow.offer(
            &id,
            &terms,
            &client,
            &developer,
            &resolver,
            &1_000_000_000,
            &100,
            &100,
            &200,
            &100,
        );
        escrow.fund(&id, &terms);
        assert_eq!(
            escrow.try_refund_expired(&id),
            Err(Ok(EscrowError::DeadlineNotReached))
        );

        env.ledger().set_timestamp(100);
        escrow.refund_expired(&id);
        escrow.claim(&id, &client);
        assert_eq!(escrow.get(&id).state, DealState::Settled);
        let tok = TokenClient::new(&env, &asset_id);
        assert_eq!(tok.balance(&client), 10_000_000_000);
    }

    #[test]
    fn prevents_duplicate_id_same_roles_and_over_ceiling() {
        let (env, _asset_id, client, developer, resolver, _cid, escrow) = setup();
        let id = digest(&env, 4);
        let terms = digest(&env, 14);

        assert_eq!(
            escrow.try_offer(&id, &terms, &client, &client, &resolver, &100, &10, &10, &10, &10),
            Err(Ok(EscrowError::InvalidRoles))
        );
        assert_eq!(
            escrow.try_offer(
                &id,
                &terms,
                &client,
                &developer,
                &resolver,
                &(MAX_DEMO_PRINCIPAL + 1),
                &10,
                &10,
                &10,
                &10
            ),
            Err(Ok(EscrowError::InvalidAmount))
        );
        escrow.offer(
            &id, &terms, &client, &developer, &resolver, &1_000, &10, &10, &10, &10,
        );
        assert_eq!(
            escrow
                .try_offer(&id, &terms, &client, &developer, &resolver, &1_000, &10, &10, &10, &10),
            Err(Ok(EscrowError::DuplicateDealId))
        );
    }
}
