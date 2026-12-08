package com.monsoonshield.web;

import com.monsoonshield.AppConfig.Settings;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Stops one visitor from flooding the map with reports or using up the processor, even if nginx is not in front. */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final String BODY = """
            {"title":"Too Many Requests","status":429,"detail":"Too many requests. Wait a minute, then try again."}""";

    private final RateLimiter writes;
    private final RateLimiter heavyReads;

    public RateLimitFilter(Settings settings) {
        this.writes = new RateLimiter(settings.writesPerMinute(), System::currentTimeMillis);
        this.heavyReads = new RateLimiter(settings.heavyReadsPerMinute(), System::currentTimeMillis);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        RateLimiter limiter = limiterFor(request);
        if (limiter == null || limiter.allow(request.getRemoteAddr())) {
            chain.doFilter(request, response);
            return;
        }
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader("Retry-After", "60");
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.getWriter().write(BODY);
    }

    /** Null when the request is cheap: files and lists. */
    private RateLimiter limiterFor(HttpServletRequest request) {
        if ("POST".equals(request.getMethod())) return writes;
        String path = request.getServletPath();
        return path.startsWith("/api/simulation") || path.startsWith("/api/places/") ? heavyReads : null;
    }
}
