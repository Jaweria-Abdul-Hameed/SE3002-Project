package com.grash.integration;

import com.grash.dto.RequestApproveDTO;
import com.grash.dto.RequestPostDTO;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import com.grash.service.RequestService;
import com.grash.service.WebhookDispatchService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import static com.grash.utils.Helper.setCurrentUser;
import static org.junit.jupiter.api.Assertions.*;

import static org.mockito.Mockito.doAnswer;

/**
 * Section 5: controlled failure and recovery of a state-changing operation (W2 approve).
 *
 * <p>Approving a request writes twice: it inserts the work order, then links it to the request
 * ({@code RequestService.createWorkOrderFromRequest}). A test double wraps the real
 * {@link RequestRepository} and, while "the database is down", fails the second write, as if the
 * connection dropped after the work order was inserted but before the approval was complete.</p>
 *
 * <p>The test checks the persisted state after the failure (nothing half-done: no work order, the
 * request still pending), restores the dependency, retries, and checks the final state (exactly one
 * work order, linked both ways), then retries once more to check that no duplicate is created.
 * Runs against a real PostgreSQL (Testcontainers) with real transactions: this class is not
 * {@code @Transactional}, so each service call commits or rolls back for real.</p>
 *
 * <p>Owner: Muhammad Aun. Risk PR-8. Run: {@code mvn -f api/pom.xml -Pteam -Dtest=ApproveFailureRecoveryIT test}.</p>
 */
class ApproveFailureRecoveryIT extends AbstractIntegrationTest {

    @Autowired private RequestService requestService;
    @Autowired private UserRepository userRepository;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private CompanySettingsRepository companySettingsRepository;
    @Autowired private SubscriptionRepository subscriptionRepository;
    @Autowired private SubscriptionPlanRepository subscriptionPlanRepository;
    @Autowired private GeneralPreferencesRepository generalPreferencesRepository;
    @Autowired private CurrencyRepository currencyRepository;
    @Autowired private EntityManager em;
    @Autowired private PlatformTransactionManager transactionManager;

    /** The test double: the real repository, plus a switch that makes the approval's link write fail. */
    @MockitoSpyBean private RequestRepository requestRepository;
    @MockitoBean private WebhookDispatchService webhookDispatchService;

    private final AtomicBoolean databaseDown = new AtomicBoolean(false);
    private final AtomicInteger failedWrites = new AtomicInteger();
    private User admin;

    @BeforeEach
    void setUp() {
        // Only the approval's link write (a request that now has a work order), and only while the database is
        // "down", fails. Every other call goes to the real repository (the spy delegates to it).
        doAnswer(invocation -> {
            failedWrites.incrementAndGet();
            throw new DataAccessResourceFailureException("Simulated outage: database connection lost before the approval was saved");
        }).when(requestRepository).save(ArgumentMatchers.<Request>argThat(
                toSave -> databaseDown.get() && toSave != null && toSave.getWorkOrder() != null));

        // The test data is created and committed in one transaction; the approvals below then run in their own.
        admin = new TransactionTemplate(transactionManager).execute(status -> createCompanyAndAdmin());
        setCurrentUser(admin);
    }

    private User createCompanyAndAdmin() {
        String run = UUID.randomUUID().toString().substring(0, 8); // data is committed, so keep it unique per test
        SubscriptionPlan plan = subscriptionPlanRepository.save(SubscriptionPlan.builder()
                .name("Recovery plan " + run).monthlyCostPerUser(10.0).yearlyCostPerUser(100.0)
                .features(new HashSet<>()).build());
        Subscription subscription = subscriptionRepository.save(Subscription.builder().usersCount(5).subscriptionPlan(plan).build());
        CompanySettings settings = companySettingsRepository.save(new CompanySettings());
        Company company = new Company("Recovery company " + run, 10, subscription);
        company.setCompanySettings(settings);
        company = companyRepository.save(company);
        settings.setCompany(company);
        companySettingsRepository.save(settings);
        GeneralPreferences gp = settings.getGeneralPreferences();
        gp.setCurrency(currencyRepository.findFirstBy().get());
        gp.setDateFormat(DateFormat.MMDDYY);
        gp.setTimeZone("UTC");
        generalPreferencesRepository.save(gp);

        Role adminRole = roleRepository.save(Role.builder()
                .name("Admin").roleType(RoleType.ROLE_CLIENT).code(RoleCode.ADMIN).companySettings(settings)
                .createPermissions(new HashSet<>(List.of(PermissionEntity.REQUESTS, PermissionEntity.WORK_ORDERS)))
                .viewPermissions(new HashSet<>(List.of(PermissionEntity.REQUESTS, PermissionEntity.SETTINGS, PermissionEntity.WORK_ORDERS)))
                .viewOtherPermissions(new HashSet<>(List.of(PermissionEntity.REQUESTS, PermissionEntity.WORK_ORDERS)))
                .editOtherPermissions(new HashSet<>(List.of(PermissionEntity.REQUESTS)))
                .deleteOtherPermissions(new HashSet<>())
                .build());

        User admin = new User();
        admin.setFirstName("Recovery");
        admin.setLastName("Admin");
        admin.setEmail("recovery-" + run + "@se3002.test");
        admin.setUsername("recovery" + run);
        admin.setPassword("encoded");
        admin.setRole(adminRole);
        admin.setCompany(company);
        admin.setEnabled(true);
        admin.setSuperAccountRelations(new ArrayList<>());
        admin.setUserSettings(new UserSettings());
        return userRepository.save(admin);
    }

    private long workOrdersFor(Long requestId) {
        return em.createQuery("select count(w) from WorkOrder w where w.parentRequest.id = :id", Long.class)
                .setParameter("id", requestId).getSingleResult();
    }

    private Long linkedWorkOrder(Long requestId) {
        return em.createQuery("select w.id from Request r left join r.workOrder w where r.id = :id", Long.class)
                .setParameter("id", requestId).getSingleResult();
    }

    @Test
    @DisplayName("REC-1 approve: database fails before the approval is saved -> nothing persisted; restore, retry -> exactly one work order")
    void approveFailsMidWayThenRecovers() {
        RequestPostDTO post = new RequestPostDTO();
        post.setTitle("REC-1 Leaking tap in Room 101");
        post.setDescription("Failure-and-recovery test");
        post.setPriority(Priority.LOW);
        Long requestId = requestService.create(post, admin).getId();
        assertEquals(0, workOrdersFor(requestId), "starting state: a pending request with no work order");

        // 1. The dependency becomes unavailable during the approval.
        databaseDown.set(true);
        DataAccessResourceFailureException failure = assertThrows(DataAccessResourceFailureException.class,
                () -> requestService.approve(requestId, new RequestApproveDTO(), admin));
        assertTrue(failure.getMessage().contains("Simulated outage"));
        assertEquals(1, failedWrites.get(), "the failure was injected exactly once, after the work order insert");

        // 2. Persisted state after the failure: the whole approval was rolled back.
        em.clear();
        assertEquals(0, workOrdersFor(requestId), "no orphan work order is left behind (PR-8)");
        assertNull(linkedWorkOrder(requestId), "the request is not linked to any work order");
        Request afterFailure = requestRepository.findById(requestId).orElseThrow();
        assertFalse(afterFailure.isCancelled(), "the request is still pending, not cancelled");

        // 3. Restore the dependency and retry the same operation.
        databaseDown.set(false);
        WorkOrder created = requestService.approve(requestId, new RequestApproveDTO(), admin);

        // 4. Final state: exactly one work order, linked both ways, OPEN.
        em.clear();
        assertEquals(1, workOrdersFor(requestId), "exactly one work order after the retry");
        assertEquals(created.getId(), linkedWorkOrder(requestId), "the request points to that work order");
        assertEquals(Status.OPEN, created.getStatus());

        // 5. A second retry (e.g. the user clicks again) must not create a duplicate.
        assertThrows(com.grash.exception.CustomException.class,
                () -> requestService.approve(requestId, new RequestApproveDTO(), admin));
        em.clear();
        assertEquals(1, workOrdersFor(requestId), "still exactly one work order: no duplicate");
        assertEquals(1, failedWrites.get());
    }
}
