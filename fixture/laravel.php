<?php

declare(strict_types=1);

use App\Models\BusinessArea;
use App\Models\Inquiry;
use App\Models\MemberCompany;
use App\Models\ProductCategory;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

$website = getenv('BANI_UI_APP_DIR');
$run = getenv('BANI_UI_FIXTURE_DIR');
$token = getenv('BANI_UI_TOKEN');
$database = $run.'/fixture.sqlite';
$cli = PHP_SAPI === 'cli';

if (! $website || ! $run || ! $token || ! is_file($database) || is_link($database)) {
    throw new RuntimeException('Start the UI fixture through the Playwright runner.');
}

if (! $cli) {
    $path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '');
    $method = $_SERVER['REQUEST_METHOD'];
    if (! in_array($method, ['GET', 'HEAD'], true)
        && ! ($method === 'POST' && in_array($path, ['/lien-he', '/bao-gia', '/quan-tri/dang-nhap'], true))) {
        http_response_code(405);
        exit;
    }

    $public = realpath($website.'/public');
    $asset = realpath($public.$path);
    if ($asset && str_starts_with($asset, $public.DIRECTORY_SEPARATOR) && is_file($asset) && pathinfo($asset, PATHINFO_EXTENSION) !== 'php') {
        return false;
    }
}

require $website.'/vendor/autoload.php';
$app = require $website.'/bootstrap/app.php';
$app->useEnvironmentPath($run);
$app->useStoragePath($run.'/storage');
if (preg_match('~^[A-Za-z]:/~', $run, $drive)) {
    $app->addAbsoluteCachePathPrefix($drive[0]);
}
try {
    if ($cli) {
        $app->make(Kernel::class)->bootstrap();
    } else {
        $request = Request::capture();
        $app->instance('request', $request);
        $app->make(HttpKernel::class)->bootstrap();
    }
} catch (Throwable $exception) {
    http_response_code(500);
    error_log('Fixture bootstrap: '.$exception->getMessage());
    exit(1);
}

$smtpPort = (int) getenv('BANI_UI_SMTP_PORT');
$mailerIsIsolated = $smtpPort > 0
    ? config('mail.default') === 'smtp' && config('mail.mailers.smtp.host') === '127.0.0.1'
        && (int) config('mail.mailers.smtp.port') === $smtpPort && config('mail.mailers.smtp.url') === null
    : config('mail.default') === 'array';
if (config('database.default') !== 'sqlite' || config('database.connections.sqlite.database') !== $database
    || config('database.connections.sqlite.url') || ! $mailerIsIsolated
    || DB::connection()->getDriverName() !== 'sqlite' || DB::connection()->getDatabaseName() !== $database) {
    throw new RuntimeException('Fixture stopped because its isolated SQLite connection or mailer is incorrect.');
}

config(['bani.inquiry_mail_to' => 'sales@example.test']);

if ($cli && ($argv[1] ?? null) === 'init') {
    $console = $app->make(Kernel::class);
    if ($console->call('migrate', ['--force' => true]) !== 0) {
        throw new RuntimeException($console->output());
    }

    $category = ProductCategory::create(['name' => 'Bê tông khí chưng áp', 'slug' => 'be-tong-khi-chung-ap']);
    $brick = $category->products()->create([
        'name' => 'Gạch bê tông khí chưng áp AAC', 'slug' => 'minh-hoa-gach-aac',
        'status' => 'published', 'published_at' => now(),
    ]);
    $brick->variants()->create(['label' => 'Quy cách minh họa A', 'unit' => 'viên', 'sort_order' => 1]);
    $brick->variants()->create(['label' => 'Quy cách minh họa B', 'unit' => 'm³', 'sort_order' => 2]);
    $category->products()->create([
        'name' => 'Tấm bê tông khí chưng áp', 'slug' => 'minh-hoa-tam-be-tong-khi',
        'status' => 'published', 'published_at' => now(),
    ]);
    if (getenv('BANI_UI_CATALOGUE_PAGES') === '1') {
        $pagination = ProductCategory::create(['name' => 'Nhóm kiểm thử phân trang', 'slug' => 'phan-trang-kiem-thu']);
        for ($index = 1; $index <= 13; $index++) {
            $pagination->products()->create([
                'name' => 'Sản phẩm kiểm thử '.$index, 'slug' => 'kiem-thu-phan-trang-'.$index,
                'status' => 'published', 'published_at' => now(),
            ]);
        }
    }
    BusinessArea::create(['name' => 'Nội thất', 'slug' => 'noi-that', 'status' => 'published']);
    BusinessArea::create(['name' => 'Lĩnh vực ẩn kiểm thử', 'slug' => 'linh-vuc-an', 'status' => 'hidden']);
    MemberCompany::create(['name' => 'Thành viên công khai kiểm thử', 'website_url' => 'https://member.example.test', 'is_visible' => true]);
    MemberCompany::create(['name' => 'Thành viên ẩn kiểm thử', 'is_visible' => false]);
    User::create(['name' => 'Nhân viên kiểm thử', 'email' => 'sales@example.test', 'password' => $token, 'role' => 'sales', 'is_active' => true]);
    exit;
}

if ($cli && ($argv[1] ?? null) === 'count') {
    echo Inquiry::where('submission_token', $argv[2] ?? '')->count(), PHP_EOL;
    exit;
}

if ($cli) {
    exit(1);
}

if ($path === '/__bani-ui-fixture') {
    header('Content-Type: text/plain');
    echo $token;
    exit;
}

if ($method === 'POST' && $path === '/lien-he' && ($_SERVER['HTTP_X_BANI_UI_FAULT'] ?? '') === 'inquiry-insert') {
    DB::connection()->beforeExecuting(static function (string $sql, array $bindings): void {
        if (str_starts_with(strtolower($sql), 'insert into "inquiries"')) {
            throw new Illuminate\Database\QueryException('sqlite', $sql, $bindings, new PDOException('Fixture insert failure.'));
        }
    });
}

$app->handleRequest($request);
